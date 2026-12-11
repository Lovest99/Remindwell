import {
  type Appointment,
  type AppointmentStatus,
  type Branch,
  type CalendarConnection,
  type ConfirmTokenPayload,
  type DischubConfig,
  type DischubPaymentMethod,
  type DischubTransaction,
  type Patient,
  type PlatformDischubPolicy,
  type Provider,
  type ProviderAvailability,
  type PublicBookingRequest,
  type PublicBookingResponse,
  type ReminderStep,
  type ReportsData,
  type Service,
  type SuperAdminOverview,
  type TeamMember,
  type Tenant,
  type TenantPlan,
  type TenantStatus,
  type TimeOff,
  type TimeSlot,
} from '../schemas/remindwell';

export interface HandshakeResult {
  ok: boolean;
  protocolVersion: string;
  serverTime: string;
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  activeTenant: Tenant;
  tenants: Tenant[];
  branch: Branch;
  capabilities: {
    workspaceSync: boolean;
    publicBooking: boolean;
    confirmLinks: boolean;
    dischubDeposits: boolean;
  };
}

export interface HealthSubsystemCheck {
  id: string;
  name: string;
  status: 'operational' | 'degraded' | 'down';
  uptime: string;
  latencyMs: number;
}

export interface HealthStatusResult {
  ok: boolean;
  service: string;
  protocolVersion: string;
  serverTime: string;
  uptimeSeconds: number;
  tenantsLoaded: number;
  checks: HealthSubsystemCheck[];
}

export interface DemoRequestInput {
  clinicName: string;
  contactName: string;
  phone: string;
  email: string;
  clinicians: string;
  plan: string;
  clinicType?: string;
  branches?: string;
  role?: string;
  preferredDate?: string;
  preferredTime?: string;
  meetingFormat?: 'whatsapp_video' | 'google_meet' | 'onsite_harare';
  priorities?: string[];
  currentSystem?: string;
  notes?: string;
}

export interface DemoSlotAvailability {
  date: string;
  timezone: string;
  slots: Array<{ time: string; available: boolean }>;
}

export interface DemoRequestResponse {
  ok: boolean;
  request: DemoRequestInput & {
    id: string;
    refCode: string;
    createdAt: string;
  };
}

// Session handshake credentials live strictly in memory (never in localStorage/sessionStorage).
let sessionToken: string | null = null;
let activeTenantIdMem: string | null = null;
let handshakeState: HandshakeResult | null = null;
let inflightHandshake: Promise<HandshakeResult> | null = null;

async function parseJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return { error: text };
  }
}

async function rawFetch<T>(
  path: string,
  options: RequestInit & { includeAuth?: boolean } = {}
): Promise<T> {
  const { includeAuth = true, headers: extraHeaders, ...rest } = options;
  const headers = new Headers(extraHeaders);
  if (rest.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (includeAuth && sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }
  if (includeAuth && activeTenantIdMem) {
    headers.set('X-Remindwell-Tenant', activeTenantIdMem);
  }

  const res = await fetch(path, {
    ...rest,
    headers,
    cache: 'no-store',
  });

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    const message =
      typeof payload.error === 'string' && payload.error.trim().length > 0
        ? payload.error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return payload as T;
}

async function performHandshake(preferredTenantId?: string): Promise<HandshakeResult> {
  const timezone =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : 'Africa/Harare';

  const result = await rawFetch<HandshakeResult>('/api/handshake', {
    method: 'POST',
    includeAuth: false,
    body: JSON.stringify({
      clientVersion: '2027.1-web',
      timezone,
      preferredTenantId: preferredTenantId ?? activeTenantIdMem ?? undefined,
      existingToken: sessionToken ?? undefined,
    }),
  });

  sessionToken = result.sessionToken;
  activeTenantIdMem = result.activeTenant.id;
  handshakeState = result;
  return result;
}

async function ensureHandshake(): Promise<HandshakeResult> {
  if (sessionToken && handshakeState) {
    return handshakeState;
  }
  if (!inflightHandshake) {
    inflightHandshake = performHandshake().finally(() => {
      inflightHandshake = null;
    });
  }
  return inflightHandshake;
}

async function workspaceFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  await ensureHandshake();
  return rawFetch<T>(path, { ...options, includeAuth: true });
}

export const remindwellApi = {
  simulateNextFailure: false,

  // --- Handshake, Health & Public Lead Capture ---
  async handshake(preferredTenantId?: string): Promise<HandshakeResult> {
    if (preferredTenantId) {
      inflightHandshake = performHandshake(preferredTenantId).finally(() => {
        inflightHandshake = null;
      });
      return inflightHandshake;
    }
    return ensureHandshake();
  },

  getHandshakeState(): HandshakeResult | null {
    return handshakeState;
  },

  async getHealthStatus(): Promise<HealthStatusResult> {
    return rawFetch<HealthStatusResult>('/api/health', { includeAuth: false });
  },

  async getDemoSlots(dateISO: string): Promise<DemoSlotAvailability> {
    return rawFetch<DemoSlotAvailability>(
      `/api/public/demo-slots?date=${encodeURIComponent(dateISO)}`,
      { includeAuth: false }
    );
  },

  async submitDemoRequest(input: DemoRequestInput): Promise<DemoRequestResponse> {
    return rawFetch<DemoRequestResponse>('/api/public/demo-request', {
      method: 'POST',
      includeAuth: false,
      body: JSON.stringify(input),
    });
  },

  // --- Multi-tenant context & Super Admin ---
  async getTenantContext(): Promise<{
    activeTenant: Tenant;
    tenants: Tenant[];
    branch: Branch;
  }> {
    return workspaceFetch<{
      activeTenant: Tenant;
      tenants: Tenant[];
      branch: Branch;
    }>('/api/workspace/context');
  },

  async setActiveTenant(tenantId: string): Promise<Tenant> {
    await ensureHandshake();
    const res = await rawFetch<{
      tenant: Tenant;
      sessionToken?: string;
      expiresAt?: string;
    }>('/api/workspace/tenant', {
      method: 'POST',
      includeAuth: true,
      body: JSON.stringify({ tenantId }),
    });

    activeTenantIdMem = res.tenant.id;
    if (res.sessionToken) {
      sessionToken = res.sessionToken;
    }
    if (handshakeState) {
      handshakeState = {
        ...handshakeState,
        activeTenant: res.tenant,
        sessionToken: res.sessionToken ?? handshakeState.sessionToken,
        expiresAt: res.expiresAt ?? handshakeState.expiresAt,
      };
    }
    return res.tenant;
  },

  async getSuperAdminOverview(): Promise<SuperAdminOverview> {
    return rawFetch<SuperAdminOverview>('/api/superadmin/overview', {
      includeAuth: true,
    });
  },

  async createTenant(input: {
    orgName: string;
    slug?: string;
    city: string;
    address: string;
    phone: string;
    ownerName: string;
    ownerEmail: string;
    plan: TenantPlan;
    brandColor: string;
    dischubEnabled: boolean;
  }): Promise<Tenant> {
    return rawFetch<Tenant>('/api/superadmin/tenants', {
      method: 'POST',
      includeAuth: true,
      body: JSON.stringify(input),
    });
  },

  async updateTenant(
    tenantId: string,
    patch: Partial<{ status: TenantStatus; plan: TenantPlan; dischubEnabled: boolean }>
  ): Promise<Tenant> {
    return rawFetch<Tenant>(`/api/superadmin/tenants/${encodeURIComponent(tenantId)}`, {
      method: 'PATCH',
      includeAuth: true,
      body: JSON.stringify(patch),
    });
  },

  async deleteTenant(tenantId: string): Promise<void> {
    await rawFetch<{ ok: boolean }>(
      `/api/superadmin/tenants/${encodeURIComponent(tenantId)}`,
      {
        method: 'DELETE',
        includeAuth: true,
      }
    );
  },

  async updatePlatformPolicy(
    patch: Partial<PlatformDischubPolicy>
  ): Promise<PlatformDischubPolicy> {
    return rawFetch<PlatformDischubPolicy>('/api/superadmin/policy', {
      method: 'PATCH',
      includeAuth: true,
      body: JSON.stringify(patch),
    });
  },

  // --- Branch ---
  async getBranch(slug?: string): Promise<Branch> {
    const query = slug ? `?slug=${encodeURIComponent(slug)}` : '';
    return workspaceFetch<Branch>(`/api/workspace/branch${query}`);
  },

  async updateBranch(updates: Partial<Branch>): Promise<Branch> {
    return workspaceFetch<Branch>('/api/workspace/branch', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  // --- Dashboard Today & Appointments ---
  async getTodayDashboard(dateISO: string): Promise<{
    branch: Branch;
    appointments: Appointment[];
    unscheduled: Appointment[];
    providers: Provider[];
    services: Service[];
    patients: Patient[];
  }> {
    return workspaceFetch(`/api/workspace/today?date=${encodeURIComponent(dateISO)}`);
  },

  async createAppointment(input: {
    patientId: string;
    serviceId: string;
    providerId: string;
    date: string;
    startTime: string;
    status?: AppointmentStatus;
    paymentMethod?: DischubPaymentMethod;
  }): Promise<Appointment> {
    return workspaceFetch<Appointment>('/api/workspace/appointments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async getAppointments(params?: {
    startDate?: string;
    endDate?: string;
    status?: AppointmentStatus | 'all';
    providerId?: string;
    serviceId?: string;
  }): Promise<{
    appointments: Appointment[];
    providers: Provider[];
    services: Service[];
    patients: Patient[];
    branch: Branch;
  }> {
    const search = new URLSearchParams();
    if (params?.startDate) search.set('startDate', params.startDate);
    if (params?.endDate) search.set('endDate', params.endDate);
    if (params?.status) search.set('status', params.status);
    if (params?.providerId) search.set('providerId', params.providerId);
    if (params?.serviceId) search.set('serviceId', params.serviceId);
    const qs = search.toString();
    return workspaceFetch(`/api/workspace/appointments${qs ? `?${qs}` : ''}`);
  },

  async updateAppointmentStatus(
    appointmentId: string,
    status: AppointmentStatus,
    actor = 'Reception'
  ): Promise<Appointment> {
    if (this.simulateNextFailure) {
      this.simulateNextFailure = false;
      throw new Error('Network timeout — status change was rolled back.');
    }
    return workspaceFetch<Appointment>(
      `/api/workspace/appointments/${encodeURIComponent(appointmentId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, actor }),
      }
    );
  },

  async rescheduleAppointment(
    appointmentId: string,
    newDate: string,
    newStartTime: string,
    actor = 'Reception'
  ): Promise<Appointment> {
    return workspaceFetch<Appointment>(
      `/api/workspace/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
      {
        method: 'PATCH',
        body: JSON.stringify({ date: newDate, startTime: newStartTime, actor }),
      }
    );
  },

  async resendConfirmLink(
    appointmentId: string
  ): Promise<{ appointment: Appointment; confirmUrl: string }> {
    return workspaceFetch<{ appointment: Appointment; confirmUrl: string }>(
      `/api/workspace/appointments/${encodeURIComponent(appointmentId)}/resend`,
      { method: 'POST' }
    );
  },

  async backfillSlot(params: {
    sourceAppointmentId: string;
    patientId: string;
  }): Promise<Appointment> {
    return workspaceFetch<Appointment>('/api/workspace/appointments/backfill', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  // --- Patients ---
  async getPatients(): Promise<{
    patients: Patient[];
    appointments: Appointment[];
    transactions: DischubTransaction[];
  }> {
    return workspaceFetch('/api/workspace/patients');
  },

  async createPatient(input: {
    name: string;
    phone: string;
    email?: string;
  }): Promise<Patient> {
    return workspaceFetch<Patient>('/api/workspace/patients', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async addPatientNote(
    patientId: string,
    content: string,
    author = 'Reception'
  ): Promise<Patient> {
    return workspaceFetch<Patient>(
      `/api/workspace/patients/${encodeURIComponent(patientId)}/notes`,
      {
        method: 'POST',
        body: JSON.stringify({ content, author }),
      }
    );
  },

  // --- Dischub Tenant Payments Ledger ---
  async getDischubLedger(): Promise<{
    config: DischubConfig;
    transactions: DischubTransaction[];
    patients: Patient[];
    services: Service[];
    summary: {
      totalCollectedCents: number;
      pendingCents: number;
      refundedCents: number;
      netSettlementCents: number;
      totalFeesCents: number;
    };
  }> {
    return workspaceFetch('/api/workspace/dischub');
  },

  async createDischubPayment(input: {
    patientName: string;
    patientPhone: string;
    serviceName: string;
    amountCents: number;
    method: DischubPaymentMethod;
    payerAccount: string;
    status?: 'paid' | 'pending';
  }): Promise<DischubTransaction> {
    return workspaceFetch<DischubTransaction>('/api/workspace/dischub/payments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async refundDischubTransaction(txId: string): Promise<DischubTransaction> {
    return workspaceFetch<DischubTransaction>(
      `/api/workspace/dischub/transactions/${encodeURIComponent(txId)}/refund`,
      { method: 'POST' }
    );
  },

  async saveDischubConfig(config: DischubConfig): Promise<DischubConfig> {
    return workspaceFetch<DischubConfig>('/api/workspace/dischub/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  },

  // --- Reports ---
  async getReports(startDate: string, endDate: string): Promise<ReportsData> {
    const search = new URLSearchParams({ startDate, endDate });
    return workspaceFetch<ReportsData>(`/api/workspace/reports?${search.toString()}`);
  },

  // --- Settings ---
  async getSettings(): Promise<{
    branch: Branch;
    services: Service[];
    providers: Provider[];
    availability: ProviderAvailability[];
    timeOff: TimeOff[];
    reminderSequences: ReminderStep[];
    team: TeamMember[];
    calendarConnection: CalendarConnection;
    dischubConfig: DischubConfig;
  }> {
    return workspaceFetch('/api/workspace/settings');
  },

  async saveService(
    service: Omit<Service, 'id' | 'slug'> & { id?: string; slug?: string }
  ): Promise<Service> {
    return workspaceFetch<Service>('/api/workspace/services', {
      method: 'POST',
      body: JSON.stringify(service),
    });
  },

  async deleteService(serviceId: string): Promise<void> {
    await workspaceFetch<{ ok: boolean }>(
      `/api/workspace/services/${encodeURIComponent(serviceId)}`,
      { method: 'DELETE' }
    );
  },

  async saveProvider(
    provider: Omit<Provider, 'id' | 'initials'> & { id?: string }
  ): Promise<Provider> {
    return workspaceFetch<Provider>('/api/workspace/providers', {
      method: 'POST',
      body: JSON.stringify(provider),
    });
  },

  async saveAvailability(avail: ProviderAvailability): Promise<ProviderAvailability> {
    return workspaceFetch<ProviderAvailability>('/api/workspace/availability', {
      method: 'PUT',
      body: JSON.stringify(avail),
    });
  },

  async addTimeOff(entry: Omit<TimeOff, 'id'>): Promise<TimeOff> {
    return workspaceFetch<TimeOff>('/api/workspace/time-off', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  },

  async deleteTimeOff(id: string): Promise<void> {
    await workspaceFetch<{ ok: boolean }>(
      `/api/workspace/time-off/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  async saveReminderStep(step: ReminderStep): Promise<ReminderStep> {
    return workspaceFetch<ReminderStep>(
      `/api/workspace/reminders/${encodeURIComponent(step.key)}`,
      {
        method: 'PUT',
        body: JSON.stringify(step),
      }
    );
  },

  async inviteTeamMember(
    email: string,
    role: TeamMember['role']
  ): Promise<TeamMember> {
    return workspaceFetch<TeamMember>('/api/workspace/team/invite', {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    });
  },

  async removeTeamMember(id: string): Promise<void> {
    await workspaceFetch<{ ok: boolean }>(
      `/api/workspace/team/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  async connectGoogleCalendar(
    email = 'desk@avondaleclinic.co.zw'
  ): Promise<CalendarConnection> {
    return workspaceFetch<CalendarConnection>('/api/workspace/calendar/connect', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async disconnectGoogleCalendar(): Promise<CalendarConnection> {
    return workspaceFetch<CalendarConnection>('/api/workspace/calendar/disconnect', {
      method: 'POST',
    });
  },

  // --- Public Booking API (resolves across all tenants by branchSlug) ---
  async getPublicBranchServices(branchSlug: string): Promise<{
    branch: Branch;
    services: Service[];
    providers: Provider[];
    dischubConfig: DischubConfig;
  }> {
    return rawFetch(
      `/api/public/branches/${encodeURIComponent(branchSlug)}`,
      { includeAuth: false }
    );
  },

  async getPublicSlots(params: {
    branchSlug: string;
    serviceSlug: string;
    providerId: string;
    date: string;
  }): Promise<{
    branch: Branch;
    service: Service;
    providers: Provider[];
    slots: TimeSlot[];
    dischubConfig: DischubConfig;
  }> {
    const search = new URLSearchParams({
      serviceSlug: params.serviceSlug,
      providerId: params.providerId,
      date: params.date,
    });
    return rawFetch(
      `/api/public/branches/${encodeURIComponent(params.branchSlug)}/slots?${search.toString()}`,
      { includeAuth: false }
    );
  },

  async postPublicBook(req: PublicBookingRequest): Promise<PublicBookingResponse> {
    return rawFetch<PublicBookingResponse>('/api/public/book', {
      method: 'POST',
      includeAuth: false,
      body: JSON.stringify(req),
    });
  },

  async getBookingByRef(
    refCode: string
  ): Promise<{ appointment: Appointment; branch: Branch }> {
    return rawFetch(
      `/api/public/bookings/ref/${encodeURIComponent(refCode)}`,
      { includeAuth: false }
    );
  },

  // --- Patient Confirm API (/c/[token]) across all tenants ---
  async verifyConfirmToken(token: string): Promise<ConfirmTokenPayload> {
    return rawFetch<ConfirmTokenPayload>(
      `/api/public/confirm/${encodeURIComponent(token)}`,
      { includeAuth: false }
    );
  },

  async postPublicConfirm(token: string): Promise<Appointment> {
    return rawFetch<Appointment>(
      `/api/public/confirm/${encodeURIComponent(token)}/accept`,
      { method: 'POST', includeAuth: false }
    );
  },

  async postPublicReschedule(
    token: string,
    slot: { date: string; startTime: string }
  ): Promise<Appointment> {
    return rawFetch<Appointment>(
      `/api/public/confirm/${encodeURIComponent(token)}/reschedule`,
      {
        method: 'POST',
        includeAuth: false,
        body: JSON.stringify(slot),
      }
    );
  },

  async postPublicCancel(token: string): Promise<Appointment> {
    return rawFetch<Appointment>(
      `/api/public/confirm/${encodeURIComponent(token)}/cancel`,
      { method: 'POST', includeAuth: false }
    );
  },

  async resetDemoData(): Promise<void> {
    await rawFetch<{ ok: boolean }>('/api/reset', {
      method: 'POST',
      includeAuth: true,
    });
    sessionToken = null;
    handshakeState = null;
    await ensureHandshake();
  },
};
