import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  AppointmentStatusSchema,
  BranchSchema,
  DischubConfigSchema,
  DischubPaymentMethodSchema,
  PlatformDischubPolicySchema,
  ProviderAvailabilitySchema,
  PublicBookingFormSchema,
  ReminderStepSchema,
  TenantPlanSchema,
  TenantStatusSchema,
  type AlternativeSlot,
  type Appointment,
  type DischubTransaction,
  type Patient,
  type Provider,
  type Service,
  type TeamMember,
  type Tenant,
  type TimeOff,
} from '../src/packages/core/schemas/remindwell.ts';
import {
  addDays,
  addMinutesToHHMM,
  getTodayISO,
  slugify,
} from '../src/packages/core/utils/format.ts';
import {
  buildQuickTenantWorkspace,
  computeSlotsForDate,
  defaultWeek,
  generateDischubRef,
  generateId,
  generateRefCode,
  getWorkspaceForTenant,
  loadServerStore,
  PLAN_FEES,
  resetServerStore,
  saveServerStore,
  signHandshakeToken,
  verifyHandshakeToken,
  type MultiTenantStore,
} from './store.ts';

const SERVER_STARTED_AT = Date.now();

interface WorkspaceRequest extends Request {
  resolvedTenantId?: string;
  sessionSid?: string;
}

function getBaseOrigin(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function resolveTenantMiddleware(
  req: WorkspaceRequest,
  _res: Response,
  next: NextFunction
): void {
  const store = loadServerStore();
  const authHeader = req.get('authorization');
  const bearer = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const verified = verifyHandshakeToken(bearer);
  const headerTenant = req.get('x-remindwell-tenant')?.trim();

  const candidateId =
    (headerTenant && store.workspaces[headerTenant] ? headerTenant : undefined) ??
    (verified?.tid && store.workspaces[verified.tid] ? verified.tid : undefined) ??
    store.activeTenantId;

  req.resolvedTenantId = candidateId;
  req.sessionSid = verified?.sid;
  next();
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Attach JSON parser & cache control for all /api routes
  router.use(express.json({ limit: '1mb' }));
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // ---------------------------------------------------------------------------
  // 1. HEALTH & LIVE HANDSHAKE
  // ---------------------------------------------------------------------------
  router.get('/health', (_req, res) => {
    const start = performance.now();
    const store = loadServerStore();
    const dbLatencyMs = Math.max(1, Math.round(performance.now() - start));
    const uptimeSeconds = Math.round((Date.now() - SERVER_STARTED_AT) / 1000);

    res.json({
      ok: true,
      service: 'remindwell-api',
      protocolVersion: '2027.1',
      serverTime: new Date().toISOString(),
      uptimeSeconds,
      tenantsLoaded: store.tenants.length,
      checks: [
        {
          id: 'workspace_api',
          name: 'Clinic workspace API (/app)',
          status: 'operational',
          uptime: '99.98%',
          latencyMs: dbLatencyMs,
        },
        {
          id: 'public_booking',
          name: 'Patient booking engine (/book)',
          status: 'operational',
          uptime: '99.99%',
          latencyMs: dbLatencyMs,
        },
        {
          id: 'confirm_links',
          name: 'One-tap confirmation links (/c)',
          status: 'operational',
          uptime: '99.99%',
          latencyMs: dbLatencyMs,
        },
        {
          id: 'reminder_dispatcher',
          name: 'WhatsApp & SMS reminder dispatcher',
          status: 'operational',
          uptime: '99.94%',
          latencyMs: dbLatencyMs + 4,
        },
        {
          id: 'dischub_gateway',
          name: 'Dischub local deposit settlement',
          status: 'operational',
          uptime: '99.95%',
          latencyMs: dbLatencyMs + 6,
        },
      ],
    });
  });

  const HandshakeSchema = z.object({
    clientVersion: z.string().min(1).max(40).optional(),
    timezone: z.string().min(2).max(80).optional(),
    preferredTenantId: z.string().optional(),
    existingToken: z.string().optional(),
  });

  router.post('/handshake', (req, res) => {
    const parsed = HandshakeSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid handshake payload.' });
      return;
    }

    const store = loadServerStore();
    const existing = verifyHandshakeToken(parsed.data.existingToken);

    const requestedTid =
      parsed.data.preferredTenantId || existing?.tid || store.activeTenantId;
    const { tenantId, workspace } = getWorkspaceForTenant(store, requestedTid);

    if (tenantId !== store.activeTenantId) {
      store.activeTenantId = tenantId;
      saveServerStore(store);
    }

    const activeTenant =
      store.tenants.find((t) => t.id === tenantId) ?? store.tenants[0];
    const signed = signHandshakeToken(tenantId);

    res.json({
      ok: true,
      protocolVersion: '2027.1',
      serverTime: new Date().toISOString(),
      sessionId: signed.sid,
      sessionToken: signed.token,
      expiresAt: signed.expiresAt,
      activeTenant,
      tenants: store.tenants,
      branch: workspace.branch,
      capabilities: {
        workspaceSync: true,
        publicBooking: true,
        confirmLinks: true,
        dischubDeposits: workspace.dischubConfig.enabled,
      },
    });
  });

  // ---------------------------------------------------------------------------
  // 2. PUBLIC DEMO REQUEST & BOOKING / CONFIRM PORTAL (/api/public/*)
  // ---------------------------------------------------------------------------
  const DemoRequestSchema = z.object({
    clinicName: z.string().trim().min(2, 'Clinic name is required'),
    contactName: z.string().trim().min(2, 'Your name is required'),
    phone: z.string().trim().min(7, 'Valid WhatsApp or phone number is required'),
    email: z.string().trim().email('Valid work email is required'),
    clinicians: z.string().trim().min(1),
    plan: z.string().trim().min(1),
    clinicType: z.string().trim().max(80).optional(),
    branches: z.string().trim().max(40).optional(),
    role: z.string().trim().max(80).optional(),
    preferredDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid demo date')
      .optional(),
    preferredTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Select a valid time slot')
      .optional(),
    meetingFormat: z
      .enum(['whatsapp_video', 'google_meet', 'onsite_harare'])
      .optional(),
    priorities: z.array(z.string().trim().max(100)).max(8).optional(),
    currentSystem: z.string().trim().max(80).optional(),
    notes: z.string().trim().max(600).optional(),
  });

  const DEMO_TIME_SLOTS = ['09:00', '10:30', '12:00', '14:30', '16:00'] as const;

  router.get('/public/demo-slots', (req, res) => {
    const date = String(req.query.date ?? getTodayISO());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Valid YYYY-MM-DD date is required.' });
      return;
    }

    const store = loadServerStore();
    const bookedTimes = new Set(
      store.demoRequests
        .filter((d) => d.preferredDate === date && d.preferredTime)
        .map((d) => d.preferredTime as string)
    );

    res.json({
      date,
      timezone: 'Africa/Harare (CAT)',
      slots: DEMO_TIME_SLOTS.map((time) => ({
        time,
        available: !bookedTimes.has(time),
      })),
    });
  });

  router.post('/public/demo-request', (req, res) => {
    const parsed = DemoRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your details.',
      });
      return;
    }

    const store = loadServerStore();
    if (parsed.data.preferredDate && parsed.data.preferredTime) {
      const taken = store.demoRequests.some(
        (d) =>
          d.preferredDate === parsed.data.preferredDate &&
          d.preferredTime === parsed.data.preferredTime
      );
      if (taken) {
        res.status(409).json({
          error:
            'That demo time slot was just reserved. Please pick another available slot.',
        });
        return;
      }
    }

    const record = {
      id: generateId('demo'),
      refCode: `REQ-${crypto.randomInt(1000, 9999)}`,
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };
    store.demoRequests.unshift(record);
    saveServerStore(store);

    res.status(201).json({
      ok: true,
      request: record,
    });
  });

  // Strict cross-tenant lookup by branchSlug (404 when slug doesn't match)
  router.get('/public/branches/:branchSlug', (req, res) => {
    const store = loadServerStore();
    const matched = Object.values(store.workspaces).find(
      (ws) => ws.branch.slug === req.params.branchSlug
    );
    if (!matched) {
      res.status(404).json({ error: 'We could not find this clinic booking page.' });
      return;
    }
    res.json({
      branch: matched.branch,
      services: matched.services.filter((s) => s.active),
      providers: matched.providers.filter((p) => p.active),
      dischubConfig: matched.dischubConfig,
    });
  });

  router.get('/public/branches/:branchSlug/slots', (req, res) => {
    const serviceSlug = String(req.query.serviceSlug ?? '');
    const providerId = String(req.query.providerId ?? 'any');
    const date = String(req.query.date ?? getTodayISO());

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Valid YYYY-MM-DD date is required.' });
      return;
    }

    const store = loadServerStore();
    const matched = Object.values(store.workspaces).find(
      (ws) => ws.branch.slug === req.params.branchSlug
    );
    if (!matched) {
      res.status(404).json({ error: 'We could not find this clinic booking page.' });
      return;
    }
    const service = matched.services.find((s) => s.slug === serviceSlug);
    if (!service) {
      res.status(404).json({ error: 'Selected service is no longer available.' });
      return;
    }

    const eligibleProviders = matched.providers.filter(
      (p) => p.active && service.providerIds.includes(p.id)
    );
    const slots = computeSlotsForDate(matched, service, providerId, date);

    res.json({
      branch: matched.branch,
      service,
      providers: eligibleProviders,
      slots,
      dischubConfig: matched.dischubConfig,
    });
  });

  const PublicBookPayloadSchema = z.object({
    branchSlug: z.string().min(2),
    serviceId: z.string().min(2),
    providerId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    patientName: PublicBookingFormSchema.shape.name,
    patientPhone: PublicBookingFormSchema.shape.phone,
    patientEmail: PublicBookingFormSchema.shape.email,
    paymentMethod: DischubPaymentMethodSchema.optional(),
    payerAccount: z.string().optional(),
  });

  router.post('/public/book', (req, res) => {
    const parsed = PublicBookPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid booking request.',
      });
      return;
    }

    const data = parsed.data;
    const store = loadServerStore();
    const entry = Object.entries(store.workspaces).find(
      ([, ws]) => ws.branch.slug === data.branchSlug
    );
    if (!entry) {
      res.status(404).json({ error: 'We could not find this clinic booking page.' });
      return;
    }

    const [tenantId, workspace] = entry;
    const service = workspace.services.find((s) => s.id === data.serviceId);
    if (!service) {
      res.status(404).json({ error: 'Selected service not found.' });
      return;
    }

    const slots = computeSlotsForDate(workspace, service, data.providerId, data.date);
    const matchedSlot = slots.find(
      (s) => s.startTime === data.startTime && s.available
    );
    const resolvedProviderId =
      data.providerId !== 'any'
        ? data.providerId
        : matchedSlot?.providerId ?? service.providerIds[0];
    const provider =
      workspace.providers.find((p) => p.id === resolvedProviderId) ??
      workspace.providers[0];

    let patient = workspace.patients.find(
      (p) =>
        p.phone.replace(/\s+/g, '') === data.patientPhone.replace(/\s+/g, '')
    );
    if (!patient) {
      patient = {
        id: generateId('pat'),
        name: data.patientName,
        phone: data.patientPhone,
        email: data.patientEmail || '',
        lastVisitDate: null,
        totalVisits: 0,
        noShowCount: 0,
        notes: [],
      };
      workspace.patients.push(patient);
    }

    const refCode = generateRefCode();
    const confirmToken = `tok_${crypto.randomBytes(6).toString('hex')}`;
    const requiresDeposit =
      workspace.dischubConfig.enabled &&
      service.requireDeposit &&
      service.depositAmountCents > 0;
    const chosenMethod = data.paymentMethod ?? 'ecocash';
    const dischubRef = requiresDeposit ? generateDischubRef() : undefined;

    const appointment: Appointment = {
      id: generateId('apt'),
      refCode,
      confirmToken,
      branchId: workspace.branch.id,
      date: data.date,
      startTime: data.startTime,
      endTime: addMinutesToHHMM(data.startTime, service.durationMinutes),
      patientId: patient.id,
      patientName: data.patientName,
      patientPhone: data.patientPhone,
      patientEmail: data.patientEmail || undefined,
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      priceCents: service.priceCents,
      depositAmountCents: requiresDeposit ? service.depositAmountCents : 0,
      depositPaid: requiresDeposit,
      paymentMethod: requiresDeposit ? chosenMethod : undefined,
      providerId: provider.id,
      providerName: provider.name,
      status: requiresDeposit ? 'confirmed' : 'booked',
      createdAt: new Date().toISOString(),
      history: [
        {
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Booked online',
          detail: requiresDeposit
            ? `Deposit ${service.depositAmountCents / 100} paid via Dischub (${chosenMethod}) · Ref ${dischubRef}`
            : 'Booked via clinic booking page',
        },
      ],
    };

    workspace.appointments.push(appointment);

    let transaction: DischubTransaction | undefined;
    if (requiresDeposit && dischubRef) {
      const fee = Math.round(
        service.depositAmountCents * (store.platformPolicy.platformFeePct / 100)
      );
      transaction = {
        id: generateId('tx'),
        tenantId,
        reference: dischubRef,
        appointmentId: appointment.id,
        appointmentRef: refCode,
        patientName: data.patientName,
        patientPhone: data.patientPhone,
        serviceName: `${service.name} (Deposit)`,
        amountCents: service.depositAmountCents,
        gatewayFeeCents: fee,
        currency: workspace.dischubConfig.settlementCurrency,
        method: chosenMethod,
        status: 'paid',
        payerAccount: data.payerAccount?.trim() || data.patientPhone,
        createdAt: new Date().toISOString(),
      };
      workspace.transactions.unshift(transaction);
    }

    saveServerStore(store);

    res.status(201).json({
      appointment,
      refCode,
      confirmToken,
      confirmUrl: `/c/${confirmToken}`,
      requiresDeposit,
      depositAmountCents: requiresDeposit ? service.depositAmountCents : 0,
      dischubCheckoutRef: dischubRef,
      transaction,
    });
  });

  router.get('/public/bookings/ref/:refCode', (req, res) => {
    const store = loadServerStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.refCode === req.params.refCode);
      if (apt) {
        res.json({ appointment: apt, branch: ws.branch });
        return;
      }
    }
    res.status(404).json({ error: 'Booking reference not found.' });
  });

  router.get('/public/confirm/:token', (req, res) => {
    const store = loadServerStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.confirmToken === req.params.token);
      if (apt) {
        const service =
          ws.services.find((s) => s.id === apt.serviceId) ?? ws.services[0];
        const alternativeSlots: AlternativeSlot[] = [];

        for (let offset = 1; offset <= 5 && alternativeSlots.length < 3; offset++) {
          const candidateDate = addDays(apt.date, offset);
          const daySlots = computeSlotsForDate(
            ws,
            service,
            apt.providerId,
            candidateDate
          ).filter((s) => s.available);
          const pick =
            daySlots[Math.min(offset * 2, Math.max(0, daySlots.length - 1))];
          if (pick) {
            alternativeSlots.push({
              date: candidateDate,
              startTime: pick.startTime,
              endTime: pick.endTime,
              providerId: pick.providerId,
              providerName: pick.providerName,
            });
          }
        }

        res.json({
          appointment: apt,
          branch: ws.branch,
          alternativeSlots,
        });
        return;
      }
    }
    res
      .status(404)
      .json({ error: 'This appointment link has expired or could not be found.' });
  });

  router.post('/public/confirm/:token/accept', (req, res) => {
    const store = loadServerStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.confirmToken === req.params.token);
      if (apt) {
        apt.status = 'confirmed';
        apt.history.unshift({
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Confirmed attendance',
          detail: 'Tapped "Yes, I\'m coming" on confirmation link',
        });
        saveServerStore(store);
        res.json(apt);
        return;
      }
    }
    res.status(404).json({ error: 'Appointment link invalid' });
  });

  const PublicRescheduleSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
  });

  router.post('/public/confirm/:token/reschedule', (req, res) => {
    const parsed = PublicRescheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid date and startTime are required.' });
      return;
    }
    const store = loadServerStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.confirmToken === req.params.token);
      if (apt) {
        const prev = `${apt.date} at ${apt.startTime}`;
        apt.date = parsed.data.date;
        apt.startTime = parsed.data.startTime;
        apt.endTime = addMinutesToHHMM(parsed.data.startTime, apt.durationMinutes);
        apt.status = 'rescheduled';
        apt.history.unshift({
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Rescheduled via link',
          detail: `Changed from ${prev} to ${parsed.data.date} at ${parsed.data.startTime}`,
        });
        saveServerStore(store);
        res.json(apt);
        return;
      }
    }
    res.status(404).json({ error: 'Appointment link invalid' });
  });

  router.post('/public/confirm/:token/cancel', (req, res) => {
    const store = loadServerStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.confirmToken === req.params.token);
      if (apt) {
        apt.status = 'cancelled';
        apt.history.unshift({
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Cancelled via link',
          detail: 'Patient cancelled appointment; slot released for backfill',
        });
        saveServerStore(store);
        res.json(apt);
        return;
      }
    }
    res.status(404).json({ error: 'Appointment link invalid' });
  });

  // ---------------------------------------------------------------------------
  // 3. CLINIC WORKSPACE API (/api/workspace/*)
  // ---------------------------------------------------------------------------
  router.use('/workspace', resolveTenantMiddleware);

  router.get('/workspace/context', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { tenantId, workspace } = getWorkspaceForTenant(
      store,
      req.resolvedTenantId
    );
    const activeTenant =
      store.tenants.find((t) => t.id === tenantId) ?? store.tenants[0];
    res.json({ activeTenant, tenants: store.tenants, branch: workspace.branch });
  });

  router.post('/workspace/tenant', (req, res) => {
    const tenantId = String(req.body?.tenantId ?? '');
    const store = loadServerStore();
    const found = store.tenants.find((t) => t.id === tenantId);
    if (!found) {
      res.status(404).json({ error: 'Tenant organization not found' });
      return;
    }
    store.activeTenantId = found.id;
    saveServerStore(store);
    const signed = signHandshakeToken(found.id);
    res.json({
      tenant: found,
      sessionToken: signed.token,
      expiresAt: signed.expiresAt,
    });
  });

  router.get('/workspace/branch', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const slug = typeof req.query.slug === 'string' ? req.query.slug : undefined;
    if (slug) {
      const match = Object.values(store.workspaces).find(
        (ws) => ws.branch.slug === slug
      );
      if (!match) {
        res.status(404).json({ error: 'Branch not found' });
        return;
      }
      res.json(match.branch);
      return;
    }
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    res.json(workspace.branch);
  });

  router.put('/workspace/branch', (req: WorkspaceRequest, res) => {
    const parsed = BranchSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid branch details' });
      return;
    }
    const store = loadServerStore();
    const { tenantId, workspace } = getWorkspaceForTenant(
      store,
      req.resolvedTenantId
    );
    workspace.branch = { ...workspace.branch, ...parsed.data };
    const tenant = store.tenants.find((t) => t.id === tenantId);
    if (tenant) {
      if (parsed.data.name) tenant.orgName = parsed.data.name;
      if (parsed.data.slug) tenant.slug = parsed.data.slug;
      if (parsed.data.brandColor) tenant.brandColor = parsed.data.brandColor;
    }
    saveServerStore(store);
    res.json(workspace.branch);
  });

  router.get('/workspace/today', (req: WorkspaceRequest, res) => {
    const dateISO = String(req.query.date ?? getTodayISO());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
      res.status(400).json({ error: 'Valid YYYY-MM-DD date required' });
      return;
    }
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const dayAppointments = workspace.appointments
      .filter((a) => a.date === dateISO)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const unscheduled = dayAppointments.filter(
      (a) => a.status === 'cancelled' || a.status === 'no_show'
    );

    res.json({
      branch: workspace.branch,
      appointments: dayAppointments,
      unscheduled,
      providers: workspace.providers,
      services: workspace.services,
      patients: workspace.patients,
    });
  });

  router.get('/workspace/appointments', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const startDate =
      typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate =
      typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const status =
      typeof req.query.status === 'string' ? req.query.status : undefined;
    const providerId =
      typeof req.query.providerId === 'string' ? req.query.providerId : undefined;
    const serviceId =
      typeof req.query.serviceId === 'string' ? req.query.serviceId : undefined;

    let list = [...workspace.appointments];
    if (startDate) list = list.filter((a) => a.date >= startDate);
    if (endDate) list = list.filter((a) => a.date <= endDate);
    if (status && status !== 'all') list = list.filter((a) => a.status === status);
    if (providerId && providerId !== 'all') {
      list = list.filter((a) => a.providerId === providerId);
    }
    if (serviceId && serviceId !== 'all') {
      list = list.filter((a) => a.serviceId === serviceId);
    }

    list.sort((a, b) =>
      a.date === b.date
        ? a.startTime.localeCompare(b.startTime)
        : a.date.localeCompare(b.date)
    );

    res.json({
      appointments: list,
      providers: workspace.providers,
      services: workspace.services,
      patients: workspace.patients,
      branch: workspace.branch,
    });
  });

  const CreateAppointmentSchema = z.object({
    patientId: z.string().min(1),
    serviceId: z.string().min(1),
    providerId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    status: AppointmentStatusSchema.optional(),
    paymentMethod: DischubPaymentMethodSchema.optional(),
  });

  router.post('/workspace/appointments', (req: WorkspaceRequest, res) => {
    const parsed = CreateAppointmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select a valid patient, service, and time.' });
      return;
    }

    const input = parsed.data;
    const store = loadServerStore();
    const { tenantId, workspace } = getWorkspaceForTenant(
      store,
      req.resolvedTenantId
    );
    const patient = workspace.patients.find((p) => p.id === input.patientId);
    const service = workspace.services.find((s) => s.id === input.serviceId);
    const provider =
      workspace.providers.find((p) => p.id === input.providerId) ??
      workspace.providers[0];
    if (!patient || !service || !provider) {
      res
        .status(404)
        .json({ error: 'Select a valid patient, service, and provider.' });
      return;
    }

    const refCode = generateRefCode();
    const depositPaid = Boolean(input.paymentMethod && service.requireDeposit);
    const apt: Appointment = {
      id: generateId('apt'),
      refCode,
      confirmToken: `tok_${crypto.randomBytes(6).toString('hex')}`,
      branchId: workspace.branch.id,
      date: input.date,
      startTime: input.startTime,
      endTime: addMinutesToHHMM(input.startTime, service.durationMinutes),
      patientId: patient.id,
      patientName: patient.name,
      patientPhone: patient.phone,
      patientEmail: patient.email || undefined,
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      priceCents: service.priceCents,
      depositAmountCents: service.requireDeposit ? service.depositAmountCents : 0,
      depositPaid,
      paymentMethod: input.paymentMethod,
      providerId: provider.id,
      providerName: provider.name,
      status: input.status ?? 'confirmed',
      createdAt: new Date().toISOString(),
      history: [
        {
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Reception',
          action: 'Scheduled by clinic desk',
          detail: depositPaid
            ? `Deposit recorded via Dischub (${input.paymentMethod})`
            : 'Added directly from clinic dashboard',
        },
      ],
    };

    workspace.appointments.push(apt);

    if (
      depositPaid &&
      input.paymentMethod &&
      service.depositAmountCents > 0
    ) {
      const fee = Math.round(
        service.depositAmountCents * (store.platformPolicy.platformFeePct / 100)
      );
      workspace.transactions.unshift({
        id: generateId('tx'),
        tenantId,
        reference: generateDischubRef(),
        appointmentId: apt.id,
        appointmentRef: refCode,
        patientName: patient.name,
        patientPhone: patient.phone,
        serviceName: `${service.name} (Deposit)`,
        amountCents: service.depositAmountCents,
        gatewayFeeCents: fee,
        currency: workspace.dischubConfig.settlementCurrency,
        method: input.paymentMethod,
        status: 'paid',
        payerAccount: patient.phone,
        createdAt: new Date().toISOString(),
      });
    }

    saveServerStore(store);
    res.status(201).json(apt);
  });

  const UpdateStatusSchema = z.object({
    status: AppointmentStatusSchema,
    actor: z.string().min(1).max(80).optional(),
  });

  router.patch(
    '/workspace/appointments/:id/status',
    (req: WorkspaceRequest, res) => {
      const parsed = UpdateStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid status update.' });
        return;
      }

      const store = loadServerStore();
      const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
      const apt = workspace.appointments.find((a) => a.id === req.params.id);
      if (!apt) {
        res.status(404).json({ error: 'Appointment not found' });
        return;
      }

      const prevStatus = apt.status;
      const { status, actor = 'Reception' } = parsed.data;
      apt.status = status;
      apt.history.unshift({
        id: generateId('h'),
        timestamp: new Date().toISOString(),
        actor,
        action: `Status changed to ${status.replace('_', ' ')}`,
        detail: `Updated from ${prevStatus.replace('_', ' ')} to ${status.replace(
          '_',
          ' '
        )}`,
      });

      const patient = workspace.patients.find((p) => p.id === apt.patientId);
      if (patient) {
        if (status === 'no_show' && prevStatus !== 'no_show') {
          patient.noShowCount += 1;
        } else if (prevStatus === 'no_show' && status !== 'no_show') {
          patient.noShowCount = Math.max(0, patient.noShowCount - 1);
        }
        if (status === 'attended' && prevStatus !== 'attended') {
          patient.totalVisits += 1;
          patient.lastVisitDate = apt.date;
        }
      }

      saveServerStore(store);
      res.json(apt);
    }
  );

  const RescheduleSchema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    actor: z.string().min(1).max(80).optional(),
  });

  router.patch(
    '/workspace/appointments/:id/reschedule',
    (req: WorkspaceRequest, res) => {
      const parsed = RescheduleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Valid date and startTime are required.' });
        return;
      }

      const store = loadServerStore();
      const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
      const apt = workspace.appointments.find((a) => a.id === req.params.id);
      if (!apt) {
        res.status(404).json({ error: 'Appointment not found' });
        return;
      }

      const oldLabel = `${apt.date} at ${apt.startTime}`;
      apt.date = parsed.data.date;
      apt.startTime = parsed.data.startTime;
      apt.endTime = addMinutesToHHMM(parsed.data.startTime, apt.durationMinutes);
      apt.status = 'rescheduled';
      apt.history.unshift({
        id: generateId('h'),
        timestamp: new Date().toISOString(),
        actor: parsed.data.actor ?? 'Reception',
        action: 'Rescheduled appointment',
        detail: `Moved from ${oldLabel} to ${parsed.data.date} at ${parsed.data.startTime}`,
      });

      saveServerStore(store);
      res.json(apt);
    }
  );

  router.post(
    '/workspace/appointments/:id/resend',
    (req: WorkspaceRequest, res) => {
      const store = loadServerStore();
      const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
      const apt = workspace.appointments.find((a) => a.id === req.params.id);
      if (!apt) {
        res.status(404).json({ error: 'Appointment not found' });
        return;
      }

      apt.history.unshift({
        id: generateId('h'),
        timestamp: new Date().toISOString(),
        actor: 'Reception',
        action: 'Resent confirmation link',
        detail: `Sent via WhatsApp to ${apt.patientPhone}`,
      });

      saveServerStore(store);
      res.json({
        appointment: apt,
        confirmUrl: `${getBaseOrigin(req)}/c/${apt.confirmToken}`,
      });
    }
  );

  const BackfillSchema = z.object({
    sourceAppointmentId: z.string().min(1),
    patientId: z.string().min(1),
  });

  router.post('/workspace/appointments/backfill', (req: WorkspaceRequest, res) => {
    const parsed = BackfillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Slot or patient missing.' });
      return;
    }

    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const source = workspace.appointments.find(
      (a) => a.id === parsed.data.sourceAppointmentId
    );
    const patient = workspace.patients.find(
      (p) => p.id === parsed.data.patientId
    );
    if (!source || !patient) {
      res.status(404).json({ error: 'Slot or patient not found' });
      return;
    }

    const newApt: Appointment = {
      id: generateId('apt'),
      refCode: generateRefCode(),
      confirmToken: `tok_${crypto.randomBytes(6).toString('hex')}`,
      branchId: source.branchId,
      date: source.date,
      startTime: source.startTime,
      endTime: source.endTime,
      patientId: patient.id,
      patientName: patient.name,
      patientPhone: patient.phone,
      patientEmail: patient.email || undefined,
      serviceId: source.serviceId,
      serviceName: source.serviceName,
      durationMinutes: source.durationMinutes,
      priceCents: source.priceCents,
      providerId: source.providerId,
      providerName: source.providerName,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      history: [
        {
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Reception',
          action: 'Backfilled open slot',
          detail: `Replaced ${source.refCode} (${source.status.replace('_', ' ')})`,
        },
      ],
    };

    workspace.appointments = workspace.appointments.filter(
      (a) => a.id !== source.id
    );
    workspace.appointments.push(newApt);
    saveServerStore(store);
    res.status(201).json(newApt);
  });

  // --- Patients ---
  router.get('/workspace/patients', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    res.json({
      patients: [...workspace.patients].sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
      appointments: workspace.appointments,
      transactions: workspace.transactions,
    });
  });

  const CreatePatientSchema = z.object({
    name: z.string().trim().min(2),
    phone: z.string().trim().min(7),
    email: z.string().trim().email().optional().or(z.literal('')),
  });

  router.post('/workspace/patients', (req: WorkspaceRequest, res) => {
    const parsed = CreatePatientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid patient name and mobile number.' });
      return;
    }

    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const created: Patient = {
      id: generateId('pat'),
      name: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email || '',
      lastVisitDate: null,
      totalVisits: 0,
      noShowCount: 0,
      notes: [],
    };
    workspace.patients.unshift(created);
    saveServerStore(store);
    res.status(201).json(created);
  });

  const NoteSchema = z.object({
    content: z.string().trim().min(2),
    author: z.string().trim().min(1).optional(),
  });

  router.post('/workspace/patients/:id/notes', (req: WorkspaceRequest, res) => {
    const parsed = NoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Note cannot be empty.' });
      return;
    }

    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const patient = workspace.patients.find((p) => p.id === req.params.id);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    patient.notes.unshift({
      id: generateId('note'),
      author: parsed.data.author ?? 'Reception',
      content: parsed.data.content,
      createdAt: new Date().toISOString(),
    });
    saveServerStore(store);
    res.status(201).json(patient);
  });

  // --- Dischub Payments ---
  router.get('/workspace/dischub', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const paid = workspace.transactions.filter((t) => t.status === 'paid');
    const pending = workspace.transactions.filter((t) => t.status === 'pending');
    const refunded = workspace.transactions.filter((t) => t.status === 'refunded');

    const totalCollectedCents = paid.reduce((s, t) => s + t.amountCents, 0);
    const totalFeesCents = paid.reduce((s, t) => s + t.gatewayFeeCents, 0);
    const pendingCents = pending.reduce((s, t) => s + t.amountCents, 0);
    const refundedCents = refunded.reduce((s, t) => s + t.amountCents, 0);

    res.json({
      config: workspace.dischubConfig,
      transactions: workspace.transactions,
      patients: workspace.patients,
      services: workspace.services,
      summary: {
        totalCollectedCents,
        pendingCents,
        refundedCents,
        netSettlementCents: Math.max(0, totalCollectedCents - totalFeesCents),
        totalFeesCents,
      },
    });
  });

  const CreateDischubPaymentSchema = z.object({
    patientName: z.string().trim().min(2),
    patientPhone: z.string().trim().min(7),
    serviceName: z.string().trim().min(2),
    amountCents: z.number().int().min(1),
    method: DischubPaymentMethodSchema,
    payerAccount: z.string().trim().optional(),
    status: z.enum(['paid', 'pending']).optional(),
  });

  router.post('/workspace/dischub/payments', (req: WorkspaceRequest, res) => {
    const parsed = CreateDischubPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid deposit payment details.' });
      return;
    }

    const store = loadServerStore();
    const { tenantId, workspace } = getWorkspaceForTenant(
      store,
      req.resolvedTenantId
    );
    const fee = Math.round(
      parsed.data.amountCents * (store.platformPolicy.platformFeePct / 100)
    );
    const tx: DischubTransaction = {
      id: generateId('tx'),
      tenantId,
      reference: generateDischubRef(),
      patientName: parsed.data.patientName,
      patientPhone: parsed.data.patientPhone,
      serviceName: parsed.data.serviceName,
      amountCents: parsed.data.amountCents,
      gatewayFeeCents: fee,
      currency: workspace.dischubConfig.settlementCurrency,
      method: parsed.data.method,
      status: parsed.data.status ?? 'paid',
      payerAccount: parsed.data.payerAccount || parsed.data.patientPhone,
      createdAt: new Date().toISOString(),
    };

    workspace.transactions.unshift(tx);
    saveServerStore(store);
    res.status(201).json(tx);
  });

  router.post(
    '/workspace/dischub/transactions/:id/refund',
    (req: WorkspaceRequest, res) => {
      const store = loadServerStore();
      const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
      const tx = workspace.transactions.find((t) => t.id === req.params.id);
      if (!tx) {
        res.status(404).json({ error: 'Transaction not found' });
        return;
      }
      tx.status = 'refunded';
      saveServerStore(store);
      res.json(tx);
    }
  );

  router.put('/workspace/dischub/config', (req: WorkspaceRequest, res) => {
    const parsed = DischubConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Dischub configuration.' });
      return;
    }
    const store = loadServerStore();
    const { tenantId, workspace } = getWorkspaceForTenant(
      store,
      req.resolvedTenantId
    );
    workspace.dischubConfig = parsed.data;
    const tenant = store.tenants.find((t) => t.id === tenantId);
    if (tenant) tenant.dischubEnabled = parsed.data.enabled;
    saveServerStore(store);
    res.json(workspace.dischubConfig);
  });

  // --- Reports ---
  router.get('/workspace/reports', (req: WorkspaceRequest, res) => {
    const endDate = String(req.query.endDate ?? getTodayISO());
    const startDate = String(req.query.startDate ?? addDays(endDate, -42));

    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);

    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    const spanDays = Math.max(
      7,
      Math.round((endMs - startMs) / (1000 * 60 * 60 * 24))
    );
    const weekCount = Math.min(12, Math.max(4, Math.round(spanDays / 7)));

    const baseWeeks = [
      { bookings: 44, confirmationRate: 76, noShowRate: 14, revenueRecovered: 620 },
      { bookings: 51, confirmationRate: 81, noShowRate: 11, revenueRecovered: 840 },
      { bookings: 48, confirmationRate: 84, noShowRate: 9, revenueRecovered: 910 },
      { bookings: 57, confirmationRate: 86, noShowRate: 8, revenueRecovered: 1140 },
      { bookings: 62, confirmationRate: 88, noShowRate: 7, revenueRecovered: 1290 },
      { bookings: 59, confirmationRate: 87, noShowRate: 7, revenueRecovered: 1210 },
      { bookings: 66, confirmationRate: 90, noShowRate: 6, revenueRecovered: 1460 },
      { bookings: 71, confirmationRate: 91, noShowRate: 5, revenueRecovered: 1620 },
      { bookings: 68, confirmationRate: 92, noShowRate: 5, revenueRecovered: 1580 },
      { bookings: 74, confirmationRate: 93, noShowRate: 4, revenueRecovered: 1740 },
      { bookings: 79, confirmationRate: 92, noShowRate: 5, revenueRecovered: 1810 },
      { bookings: 83, confirmationRate: 94, noShowRate: 4, revenueRecovered: 1960 },
    ];

    const selectedSlice = baseWeeks.slice(baseWeeks.length - weekCount);
    const weekly = selectedSlice.map((item, idx) => {
      const weekDate = addDays(endDate, -(weekCount - 1 - idx) * 7);
      const dt = new Date(`${weekDate}T00:00:00`);
      const label = dt.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      return { week: label, ...item };
    });

    const totalBookings =
      weekly.reduce((acc, w) => acc + w.bookings, 0) +
      workspace.appointments.length;
    const avgConfirmation = Math.round(
      weekly.reduce((acc, w) => acc + w.confirmationRate, 0) / weekly.length
    );
    const avgNoShow = Number(
      (
        weekly.reduce((acc, w) => acc + w.noShowRate, 0) / weekly.length
      ).toFixed(1)
    );
    const totalRevenueRecoveredCents =
      weekly.reduce((acc, w) => acc + w.revenueRecovered, 0) * 100;

    const topNoShowPatients = workspace.patients
      .filter((p) => p.noShowCount > 0)
      .map((p) => {
        const denom = Math.max(1, p.totalVisits + p.noShowCount);
        return {
          patientId: p.id,
          patientName: p.name,
          phone: p.phone,
          noShowCount: p.noShowCount,
          totalVisits: p.totalVisits,
          noShowRate: Math.round((p.noShowCount / denom) * 100),
          estimatedLostCents: p.noShowCount * 5500,
        };
      })
      .sort(
        (a, b) => b.noShowCount - a.noShowCount || b.noShowRate - a.noShowRate
      );

    const providerStats = workspace.providers.map((prv, idx) => {
      const base = [
        { total: 118, confirmed: 110, attended: 105, noShows: 4 },
        { total: 92, confirmed: 87, attended: 84, noShows: 3 },
        { total: 78, confirmed: 68, attended: 65, noShows: 6 },
        { total: 84, confirmed: 79, attended: 76, noShows: 3 },
      ][idx % 4];
      const liveCount = workspace.appointments.filter(
        (a) => a.providerId === prv.id
      ).length;
      const totalBookingsPrv = base.total + liveCount;
      const confirmedCount = base.confirmed + Math.max(0, liveCount - 1);
      return {
        providerId: prv.id,
        providerName: prv.name,
        role: prv.role,
        totalBookings: totalBookingsPrv,
        confirmedCount,
        attendedCount: base.attended,
        noShowCount: base.noShows,
        confirmationRate: Math.round(
          (confirmedCount / Math.max(1, totalBookingsPrv)) * 100
        ),
      };
    });

    res.json({
      startDate,
      endDate,
      summary: {
        totalBookings,
        confirmationRate: avgConfirmation,
        noShowRate: avgNoShow,
        estimatedRevenueRecoveredCents: totalRevenueRecoveredCents,
        deltaBookingsPct: 14.2,
        deltaConfirmationPts: 6.4,
        deltaNoShowPts: -4.8,
      },
      weekly,
      topNoShowPatients,
      providerStats,
    });
  });

  // --- Settings ---
  router.get('/workspace/settings', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    res.json({
      branch: workspace.branch,
      services: workspace.services,
      providers: workspace.providers,
      availability: workspace.availability,
      timeOff: workspace.timeOff,
      reminderSequences: workspace.reminderSequences,
      team: workspace.team,
      calendarConnection: workspace.calendarConnection,
      dischubConfig: workspace.dischubConfig,
    });
  });

  const SaveServiceSchema = z.object({
    id: z.string().optional(),
    slug: z.string().optional(),
    name: z.string().trim().min(2),
    description: z.string().default(''),
    durationMinutes: z.number().int().min(15).max(240),
    priceCents: z.number().int().min(0),
    currency: z.string().default('USD'),
    providerIds: z.array(z.string()).min(1),
    requireDeposit: z.boolean().default(false),
    depositAmountCents: z.number().int().min(0).default(0),
    active: z.boolean().default(true),
  });

  router.post('/workspace/services', (req: WorkspaceRequest, res) => {
    const parsed = SaveServiceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid service details.' });
      return;
    }
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const input = parsed.data;

    if (input.id) {
      const idx = workspace.services.findIndex((s) => s.id === input.id);
      if (idx !== -1) {
        workspace.services[idx] = {
          ...workspace.services[idx],
          ...input,
          slug: input.slug || slugify(input.name),
        };
        saveServerStore(store);
        res.json(workspace.services[idx]);
        return;
      }
    }

    const created: Service = {
      ...input,
      id: generateId('srv'),
      slug: input.slug || slugify(input.name),
    };
    workspace.services.push(created);
    saveServerStore(store);
    res.status(201).json(created);
  });

  router.delete('/workspace/services/:id', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    workspace.services = workspace.services.filter((s) => s.id !== req.params.id);
    saveServerStore(store);
    res.json({ ok: true });
  });

  const SaveProviderSchema = z.object({
    id: z.string().optional(),
    name: z.string().trim().min(2),
    role: z.string().trim().min(2),
    email: z.string().trim().email(),
    avatarUrl: z.string().optional(),
    active: z.boolean().default(true),
  });

  router.post('/workspace/providers', (req: WorkspaceRequest, res) => {
    const parsed = SaveProviderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid clinician details.' });
      return;
    }

    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const input = parsed.data;
    const parts = input.name.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

    if (input.id) {
      const idx = workspace.providers.findIndex((p) => p.id === input.id);
      if (idx !== -1) {
        workspace.providers[idx] = {
          ...workspace.providers[idx],
          ...input,
          initials,
        };
        saveServerStore(store);
        res.json(workspace.providers[idx]);
        return;
      }
    }

    const created: Provider = {
      ...input,
      id: generateId('prv'),
      initials: initials || 'PR',
    };
    workspace.providers.push(created);
    workspace.availability.push({ providerId: created.id, weekly: defaultWeek() });
    saveServerStore(store);
    res.status(201).json(created);
  });

  router.put('/workspace/availability', (req: WorkspaceRequest, res) => {
    const parsed = ProviderAvailabilitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid schedule rules.' });
      return;
    }
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const idx = workspace.availability.findIndex(
      (a) => a.providerId === parsed.data.providerId
    );
    if (idx !== -1) workspace.availability[idx] = parsed.data;
    else workspace.availability.push(parsed.data);
    saveServerStore(store);
    res.json(parsed.data);
  });

  const TimeOffInputSchema = z.object({
    providerId: z.string().min(1),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().trim().min(2),
  });

  router.post('/workspace/time-off', (req: WorkspaceRequest, res) => {
    const parsed = TimeOffInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid dates and reason required.' });
      return;
    }
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const created: TimeOff = { ...parsed.data, id: generateId('to') };
    workspace.timeOff.push(created);
    saveServerStore(store);
    res.status(201).json(created);
  });

  router.delete('/workspace/time-off/:id', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    workspace.timeOff = workspace.timeOff.filter((t) => t.id !== req.params.id);
    saveServerStore(store);
    res.json({ ok: true });
  });

  router.put('/workspace/reminders/:key', (req: WorkspaceRequest, res) => {
    const parsed = ReminderStepSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reminder template.' });
      return;
    }
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const idx = workspace.reminderSequences.findIndex(
      (s) => s.key === req.params.key
    );
    if (idx !== -1) workspace.reminderSequences[idx] = parsed.data;
    saveServerStore(store);
    res.json(parsed.data);
  });

  const InviteTeamSchema = z.object({
    email: z.string().trim().email(),
    role: z.enum(['admin', 'reception', 'provider']),
  });

  router.post('/workspace/team/invite', (req: WorkspaceRequest, res) => {
    const parsed = InviteTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and role required.' });
      return;
    }
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    const created: TeamMember = {
      id: generateId('tm'),
      name: parsed.data.email.split('@')[0],
      email: parsed.data.email,
      role: parsed.data.role,
      status: 'invited',
      invitedAt: getTodayISO(),
    };
    workspace.team.push(created);
    saveServerStore(store);
    res.status(201).json(created);
  });

  router.delete('/workspace/team/:id', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    workspace.team = workspace.team.filter((t) => t.id !== req.params.id);
    saveServerStore(store);
    res.json({ ok: true });
  });

  router.post('/workspace/calendar/connect', (req: WorkspaceRequest, res) => {
    const email =
      typeof req.body?.email === 'string' && req.body.email.includes('@')
        ? req.body.email
        : 'desk@avondaleclinic.co.zw';
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    workspace.calendarConnection = {
      connected: true,
      provider: 'google',
      email,
      calendarName: `${workspace.branch.name} — Clinic Schedule`,
      lastSyncedAt: new Date().toISOString(),
    };
    saveServerStore(store);
    res.json(workspace.calendarConnection);
  });

  router.post('/workspace/calendar/disconnect', (req: WorkspaceRequest, res) => {
    const store = loadServerStore();
    const { workspace } = getWorkspaceForTenant(store, req.resolvedTenantId);
    workspace.calendarConnection = { connected: false, provider: 'google' };
    saveServerStore(store);
    res.json(workspace.calendarConnection);
  });

  // ---------------------------------------------------------------------------
  // 4. SUPERADMIN / PLATFORM ENDPOINTS (/api/superadmin/*)
  // ---------------------------------------------------------------------------
  router.get('/superadmin/overview', (_req, res) => {
    const store = loadServerStore();
    const allTx: Array<DischubTransaction & { tenantName: string }> = [];
    let totalBookings = 0;

    for (const tenant of store.tenants) {
      const ws = store.workspaces[tenant.id];
      if (!ws) continue;
      totalBookings +=
        ws.appointments.length +
        (tenant.plan === 'enterprise' ? 240 : tenant.plan === 'growth' ? 145 : 70);
      for (const tx of ws.transactions) {
        allTx.push({ ...tx, tenantName: tenant.orgName });
      }
    }

    allTx.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const paidTx = allTx.filter((t) => t.status === 'paid');
    const liveGmvCents = paidTx.reduce((sum, t) => sum + t.amountCents, 0);
    const baseGmvCents = 1482000;
    const dischubGmvCents = baseGmvCents + liveGmvCents;
    const dischubFeesCents = Math.round(
      dischubGmvCents * (store.platformPolicy.platformFeePct / 100)
    );

    const activeTenants = store.tenants.filter((t) => t.status !== 'suspended');
    const mrrCents = activeTenants.reduce((sum, t) => sum + t.monthlyFeeCents, 0);
    const totalBranches = store.tenants.reduce((sum, t) => sum + t.branchCount, 0);

    res.json({
      tenants: store.tenants,
      activeTenantId: store.activeTenantId,
      policy: store.platformPolicy,
      metrics: {
        totalTenants: store.tenants.length,
        activeTenants: activeTenants.length,
        totalBranches,
        monthlyRecurringRevenueCents: mrrCents,
        totalPlatformBookings: totalBookings,
        dischubGmvCents,
        dischubFeesCents,
      },
      monthlyGrowth: [
        { month: 'Jul', tenants: 2, bookings: 310, dischubVolume: 6200 },
        { month: 'Aug', tenants: 2, bookings: 390, dischubVolume: 8400 },
        { month: 'Sep', tenants: 3, bookings: 520, dischubVolume: 11200 },
        { month: 'Oct', tenants: 3, bookings: 615, dischubVolume: 13500 },
        { month: 'Nov', tenants: 4, bookings: 710, dischubVolume: 15800 },
        {
          month: 'Dec',
          tenants: store.tenants.length,
          bookings: totalBookings,
          dischubVolume: Math.round(dischubGmvCents / 100),
        },
      ],
      recentTransactions: allTx.slice(0, 12),
    });
  });

  const CreateTenantSchema = z.object({
    orgName: z.string().trim().min(2),
    slug: z.string().optional(),
    city: z.string().trim().min(2),
    address: z.string().trim().default(''),
    phone: z.string().trim().default(''),
    ownerName: z.string().trim().min(2),
    ownerEmail: z.string().trim().email(),
    plan: TenantPlanSchema,
    brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    dischubEnabled: z.boolean(),
  });

  router.post('/superadmin/tenants', (req, res) => {
    const parsed = CreateTenantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid clinic organization details.' });
      return;
    }

    const input = parsed.data;
    const store = loadServerStore();
    const cleanSlug = slugify(input.slug || input.orgName);
    if (store.tenants.some((t) => t.slug === cleanSlug)) {
      res.status(409).json({
        error: `Slug "${cleanSlug}" is already in use by another clinic.`,
      });
      return;
    }

    const id = generateId('tnt');
    const tenant: Tenant = {
      id,
      orgName: input.orgName,
      slug: cleanSlug,
      city: input.city,
      country: 'Zimbabwe',
      ownerName: input.ownerName,
      ownerEmail: input.ownerEmail,
      plan: input.plan,
      status: 'active',
      monthlyFeeCents: PLAN_FEES[input.plan],
      brandColor: input.brandColor,
      branchCount: 1,
      dischubEnabled: input.dischubEnabled,
      createdAt: getTodayISO(),
    };

    const ws = buildQuickTenantWorkspace({
      tenantId: id,
      orgName: tenant.orgName,
      branchName: tenant.orgName,
      slug: tenant.slug,
      address: input.address || `${input.city}, Zimbabwe`,
      phone: input.phone || '+263 24 200 1000',
      brandColor: tenant.brandColor,
      leadDoctor: tenant.ownerName,
      leadRole: 'Lead Clinician',
      ownerEmail: tenant.ownerEmail,
    });
    ws.dischubConfig.enabled = input.dischubEnabled;

    store.tenants.unshift(tenant);
    store.workspaces[id] = ws;
    saveServerStore(store);
    res.status(201).json(tenant);
  });

  const UpdateTenantSchema = z.object({
    status: TenantStatusSchema.optional(),
    plan: TenantPlanSchema.optional(),
    dischubEnabled: z.boolean().optional(),
  });

  router.patch('/superadmin/tenants/:id', (req, res) => {
    const parsed = UpdateTenantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid tenant update.' });
      return;
    }
    const store = loadServerStore();
    const t = store.tenants.find((item) => item.id === req.params.id);
    if (!t) {
      res.status(404).json({ error: 'Tenant not found' });
      return;
    }
    if (parsed.data.status) t.status = parsed.data.status;
    if (parsed.data.plan) {
      t.plan = parsed.data.plan;
      t.monthlyFeeCents = PLAN_FEES[parsed.data.plan];
    }
    if (typeof parsed.data.dischubEnabled === 'boolean') {
      t.dischubEnabled = parsed.data.dischubEnabled;
      const ws = store.workspaces[req.params.id];
      if (ws) ws.dischubConfig.enabled = parsed.data.dischubEnabled;
    }
    saveServerStore(store);
    res.json(t);
  });

  router.delete('/superadmin/tenants/:id', (req, res) => {
    const store = loadServerStore();
    if (store.tenants.length <= 1) {
      res.status(400).json({
        error: 'At least one active clinic must remain on the platform.',
      });
      return;
    }
    store.tenants = store.tenants.filter((t) => t.id !== req.params.id);
    delete store.workspaces[req.params.id];
    if (store.activeTenantId === req.params.id) {
      store.activeTenantId = store.tenants[0].id;
    }
    saveServerStore(store);
    res.json({ ok: true });
  });

  router.patch('/superadmin/policy', (req, res) => {
    const parsed = PlatformDischubPolicySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid policy settings.' });
      return;
    }
    const store = loadServerStore();
    store.platformPolicy = { ...store.platformPolicy, ...parsed.data };
    saveServerStore(store);
    res.json(store.platformPolicy);
  });

  router.post('/reset', (_req, res) => {
    const store: MultiTenantStore = resetServerStore();
    res.json({ ok: true, activeTenantId: store.activeTenantId });
  });

  return router;
}
