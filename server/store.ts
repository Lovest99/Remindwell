import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  Appointment,
  Branch,
  CalendarConnection,
  DayKey,
  DischubConfig,
  DischubPaymentMethod,
  DischubTransaction,
  Patient,
  PlatformDischubPolicy,
  Provider,
  ProviderAvailability,
  ReminderStep,
  Service,
  TeamMember,
  Tenant,
  TenantPlan,
  TimeOff,
  TimeSlot,
} from '../src/packages/core/schemas/remindwell.ts';
import {
  addDays,
  addMinutesToHHMM,
  getDayKeyFromISO,
  getTodayISO,
} from '../src/packages/core/utils/format.ts';

export interface TenantWorkspace {
  branch: Branch;
  services: Service[];
  providers: Provider[];
  availability: ProviderAvailability[];
  timeOff: TimeOff[];
  reminderSequences: ReminderStep[];
  team: TeamMember[];
  calendarConnection: CalendarConnection;
  dischubConfig: DischubConfig;
  transactions: DischubTransaction[];
  patients: Patient[];
  appointments: Appointment[];
}

export interface DemoRequestRecord {
  id: string;
  refCode: string;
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
  createdAt: string;
}

export interface MultiTenantStore {
  activeTenantId: string;
  tenants: Tenant[];
  workspaces: Record<string, TenantWorkspace>;
  platformPolicy: PlatformDischubPolicy;
  demoRequests: DemoRequestRecord[];
}

export const PLAN_FEES: Record<TenantPlan, number> = {
  starter: 4900,
  growth: 12900,
  enterprise: 29900,
};

export const ALL_METHODS: DischubPaymentMethod[] = [
  'ecocash',
  'innbucks',
  'onemoney',
  'omari',
  'zimswitch',
  'visa',
  'mastercard',
];

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'remindwell-store.json');

// Session signing secret from env with secure runtime-random fallback
const SESSION_SECRET =
  process.env.REMINDWELL_SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

export interface HandshakeTokenPayload {
  sid: string;
  tid: string;
  iat: number;
  exp: number;
}

export function signHandshakeToken(tenantId: string): {
  token: string;
  sid: string;
  expiresAt: string;
} {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 60 * 60 * 12; // 12 hours
  const sid = `sess_${crypto.randomBytes(8).toString('hex')}`;
  const payload: HandshakeTokenPayload = { sid, tid: tenantId, iat: now, exp };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    sid,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export function verifyHandshakeToken(
  token: string | undefined
): HandshakeTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as HandshakeTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.tid || !parsed.exp || parsed.exp < now) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function defaultWeek(): Record<DayKey, Array<{ start: string; end: string }>> {
  return {
    mon: [
      { start: '08:00', end: '12:30' },
      { start: '13:30', end: '17:00' },
    ],
    tue: [
      { start: '08:00', end: '12:30' },
      { start: '13:30', end: '17:00' },
    ],
    wed: [
      { start: '08:00', end: '12:30' },
      { start: '13:30', end: '17:00' },
    ],
    thu: [
      { start: '08:00', end: '12:30' },
      { start: '13:30', end: '17:00' },
    ],
    fri: [
      { start: '08:00', end: '12:30' },
      { start: '13:30', end: '16:30' },
    ],
    sat: [{ start: '08:30', end: '12:30' }],
    sun: [],
  };
}

function defaultReminders(clinicName: string, address: string): ReminderStep[] {
  return [
    {
      key: '24h',
      label: '24 hours before',
      description: 'Primary confirmation request so patients can confirm or reschedule early.',
      enabled: true,
      channelOrder: ['whatsapp', 'sms', 'email'],
      templates: {
        whatsapp: `Hi {patient_name}, reminder for your {service} with {provider} tomorrow ({date}) at {time}. Tap to confirm or reschedule: {confirm_url}`,
        sms: `${clinicName}: {service} tomorrow at {time}. Confirm or reschedule here: {confirm_url}`,
        email: `Hello {patient_name},\n\nThis is a reminder for your {service} with {provider} on {date} at {time}.\n\nPlease confirm your attendance: {confirm_url}`,
      },
    },
    {
      key: '2h',
      label: '2 hours before',
      description: 'Short heads-up with clinic directions for confirmed bookings.',
      enabled: true,
      channelOrder: ['whatsapp', 'sms', 'email'],
      templates: {
        whatsapp: `See you in 2 hours, {patient_name}! Your {service} starts at {time} at ${address}.`,
        sms: `See you at {time} for your {service} at ${clinicName} (${address}).`,
        email: `Hi {patient_name},\n\nWe look forward to seeing you at {time} today for your {service}.`,
      },
    },
    {
      key: 'followup',
      label: 'Post-visit follow-up',
      description: 'Sent 24 hours after an attended visit with care notes and rebooking link.',
      enabled: false,
      channelOrder: ['email', 'whatsapp', 'sms'],
      templates: {
        whatsapp: `Thank you for visiting ${clinicName}, {patient_name}. Need a follow-up visit? Book anytime at {booking_url}`,
        sms: `Thanks for visiting ${clinicName}! Rebook anytime at {booking_url}`,
        email: `Dear {patient_name},\n\nThank you for visiting us. If you need a follow-up appointment, you can book online here: {booking_url}`,
      },
    },
  ];
}

function buildAvondaleWorkspace(tenantId: string): TenantWorkspace {
  const today = getTodayISO();
  const tomorrow = addDays(today, 1);
  const day2 = addDays(today, 2);
  const day3 = addDays(today, 3);
  const day5 = addDays(today, 5);
  const day7 = addDays(today, 7);
  const yesterday = addDays(today, -1);
  const lastWeek = addDays(today, -7);
  const twoWeeksAgo = addDays(today, -14);

  const branch: Branch = {
    id: 'br_avondale',
    orgName: 'Avondale Clinic Group',
    name: 'Avondale Medical & Dental',
    slug: 'avondale-main',
    timezone: 'Africa/Harare',
    address: '42 King George Rd, Avondale, Harare',
    phone: '+263 24 233 4820',
    brandColor: '#0f766e',
  };

  const providers: Provider[] = [
    {
      id: 'prv_tendai',
      name: 'Dr. Tendai Moyo',
      role: 'General Practitioner',
      initials: 'TM',
      email: 'tendai.moyo@avondaleclinic.co.zw',
      active: true,
    },
    {
      id: 'prv_rumbidzai',
      name: 'Dr. Rumbidzai Chikwanda',
      role: 'Dental Surgeon',
      initials: 'RC',
      email: 'rumbidzai@avondaleclinic.co.zw',
      active: true,
    },
    {
      id: 'prv_farai',
      name: 'Farai Nyathi',
      role: 'Physiotherapist',
      initials: 'FN',
      email: 'farai.nyathi@avondaleclinic.co.zw',
      active: true,
    },
    {
      id: 'prv_claire',
      name: 'Dr. Claire Sibanda',
      role: 'Paediatrician',
      initials: 'CS',
      email: 'claire.sibanda@avondaleclinic.co.zw',
      active: true,
    },
  ];

  const services: Service[] = [
    {
      id: 'srv_gp',
      slug: 'gp-consultation',
      name: 'GP Consultation',
      description: 'Comprehensive primary care consultation, vitals check, and prescription review.',
      durationMinutes: 30,
      priceCents: 4500,
      currency: 'USD',
      providerIds: ['prv_tendai', 'prv_claire'],
      requireDeposit: false,
      depositAmountCents: 0,
      active: true,
    },
    {
      id: 'srv_dental',
      slug: 'dental-checkup-clean',
      name: 'Dental Checkup & Clean',
      description: 'Full oral examination, ultrasonic scaling, and enamel polish.',
      durationMinutes: 45,
      priceCents: 7500,
      currency: 'USD',
      providerIds: ['prv_rumbidzai'],
      requireDeposit: true,
      depositAmountCents: 2000,
      active: true,
    },
    {
      id: 'srv_physio',
      slug: 'physiotherapy-session',
      name: 'Physiotherapy Session',
      description: 'Targeted musculoskeletal rehabilitation, manual therapy, and mobility plan.',
      durationMinutes: 45,
      priceCents: 6000,
      currency: 'USD',
      providerIds: ['prv_farai'],
      requireDeposit: true,
      depositAmountCents: 1500,
      active: true,
    },
    {
      id: 'srv_paed',
      slug: 'paediatric-wellness',
      name: 'Paediatric Wellness Check',
      description: 'Growth milestones, immunisation review, and developmental screening.',
      durationMinutes: 30,
      priceCents: 5000,
      currency: 'USD',
      providerIds: ['prv_claire', 'prv_tendai'],
      requireDeposit: false,
      depositAmountCents: 0,
      active: true,
    },
    {
      id: 'srv_followup',
      slug: 'lab-review-followup',
      name: 'Lab Review & Follow-up',
      description: 'Quick 15-minute review of blood panels, imaging results, or medication adjustments.',
      durationMinutes: 15,
      priceCents: 2500,
      currency: 'USD',
      providerIds: ['prv_tendai', 'prv_rumbidzai', 'prv_claire'],
      requireDeposit: false,
      depositAmountCents: 0,
      active: true,
    },
  ];

  const patients: Patient[] = [
    {
      id: 'pat_1',
      name: 'Chipo Marufu',
      phone: '+263 77 241 8810',
      email: 'chipo.marufu@gmail.com',
      lastVisitDate: lastWeek,
      totalVisits: 6,
      noShowCount: 0,
      notes: [
        {
          id: 'n_1',
          author: 'Tariro Dube',
          content: 'Prefers morning slots before 10:00 AM. WhatsApp reminders work best.',
          createdAt: `${lastWeek}T09:15:00Z`,
        },
      ],
    },
    {
      id: 'pat_2',
      name: 'Tinashe Gumbo',
      phone: '+263 71 892 3304',
      email: 'tgumbo@zimmail.co.zw',
      lastVisitDate: twoWeeksAgo,
      totalVisits: 5,
      noShowCount: 2,
      notes: [
        {
          id: 'n_2',
          author: 'Nyasha Gondo',
          content: 'Missed two afternoon appointments — require Dischub deposit for dental bookings.',
          createdAt: `${twoWeeksAgo}T15:30:00Z`,
        },
      ],
    },
    {
      id: 'pat_3',
      name: 'Rutendo Mashingaidze',
      phone: '+263 77 509 1142',
      email: 'rutendo.m@outlook.com',
      lastVisitDate: yesterday,
      totalVisits: 9,
      noShowCount: 0,
      notes: [],
    },
    {
      id: 'pat_4',
      name: 'Simbarashe Ncube',
      phone: '+263 78 334 9021',
      email: 'simba.ncube@gmail.com',
      lastVisitDate: lastWeek,
      totalVisits: 4,
      noShowCount: 1,
      notes: [
        {
          id: 'n_3',
          author: 'Farai Nyathi',
          content: 'Recovering from right knee meniscus tear. Bring imaging report on next visit.',
          createdAt: `${lastWeek}T11:45:00Z`,
        },
      ],
    },
    {
      id: 'pat_5',
      name: 'Anesu Makoni',
      phone: '+263 77 912 4407',
      email: 'anesu.makoni@gmail.com',
      lastVisitDate: twoWeeksAgo,
      totalVisits: 3,
      noShowCount: 1,
      notes: [],
    },
    {
      id: 'pat_6',
      name: 'Vimbai Chigumba',
      phone: '+263 71 450 6723',
      email: 'vimbai.c@icloud.com',
      lastVisitDate: lastWeek,
      totalVisits: 8,
      noShowCount: 0,
      notes: [],
    },
    {
      id: 'pat_7',
      name: 'Tatenda Zvobgo',
      phone: '+263 77 618 2299',
      email: 'tatenda.zvobgo@gmail.com',
      lastVisitDate: twoWeeksAgo,
      totalVisits: 3,
      noShowCount: 2,
      notes: [
        {
          id: 'n_4',
          author: 'Tariro Dube',
          content: 'Call 2 hours before appointment if WhatsApp link is unconfirmed.',
          createdAt: `${yesterday}T10:00:00Z`,
        },
      ],
    },
    {
      id: 'pat_8',
      name: 'Nokuthula Mpofu',
      phone: '+263 78 721 5531',
      email: 'noku.mpofu@gmail.com',
      lastVisitDate: yesterday,
      totalVisits: 4,
      noShowCount: 0,
      notes: [],
    },
  ];

  const appointments: Appointment[] = [
    {
      id: 'apt_101',
      refCode: 'RW-8401',
      confirmToken: 'tok_demo_attended',
      branchId: branch.id,
      date: today,
      startTime: '08:30',
      endTime: '09:00',
      patientId: 'pat_1',
      patientName: 'Chipo Marufu',
      patientPhone: '+263 77 241 8810',
      patientEmail: 'chipo.marufu@gmail.com',
      serviceId: 'srv_gp',
      serviceName: 'GP Consultation',
      durationMinutes: 30,
      priceCents: 4500,
      providerId: 'prv_tendai',
      providerName: 'Dr. Tendai Moyo',
      status: 'attended',
      createdAt: `${twoWeeksAgo}T10:12:00Z`,
      history: [
        {
          id: 'h_101_1',
          timestamp: `${twoWeeksAgo}T10:12:00Z`,
          actor: 'Patient',
          action: 'Booked online',
          detail: 'Booked via Avondale public booking page',
        },
        {
          id: 'h_101_2',
          timestamp: `${yesterday}T08:40:00Z`,
          actor: 'Patient',
          action: 'Confirmed via WhatsApp link',
          detail: 'Tapped "Yes, I\'m coming"',
        },
        {
          id: 'h_101_3',
          timestamp: `${today}T08:35:00Z`,
          actor: 'Tariro Dube',
          action: 'Marked attended',
          detail: 'Checked in at reception',
        },
      ],
    },
    {
      id: 'apt_102',
      refCode: 'RW-8402',
      confirmToken: 'tok_demo_today',
      branchId: branch.id,
      date: today,
      startTime: '09:30',
      endTime: '10:15',
      patientId: 'pat_3',
      patientName: 'Rutendo Mashingaidze',
      patientPhone: '+263 77 509 1142',
      patientEmail: 'rutendo.m@outlook.com',
      serviceId: 'srv_dental',
      serviceName: 'Dental Checkup & Clean',
      durationMinutes: 45,
      priceCents: 7500,
      depositAmountCents: 2000,
      depositPaid: true,
      paymentMethod: 'ecocash',
      providerId: 'prv_rumbidzai',
      providerName: 'Dr. Rumbidzai Chikwanda',
      status: 'confirmed',
      createdAt: `${lastWeek}T14:20:00Z`,
      history: [
        {
          id: 'h_102_1',
          timestamp: `${lastWeek}T14:20:00Z`,
          actor: 'Patient',
          action: 'Booked online',
          detail: 'Paid $20 deposit via Dischub (EcoCash)',
        },
        {
          id: 'h_102_2',
          timestamp: `${yesterday}T09:50:00Z`,
          actor: 'Patient',
          action: 'Confirmed',
          detail: 'Confirmed via patient link',
        },
      ],
    },
    {
      id: 'apt_103',
      refCode: 'RW-8403',
      confirmToken: 'tok_demo_booked',
      branchId: branch.id,
      date: today,
      startTime: '10:30',
      endTime: '11:15',
      patientId: 'pat_4',
      patientName: 'Simbarashe Ncube',
      patientPhone: '+263 78 334 9021',
      patientEmail: 'simba.ncube@gmail.com',
      serviceId: 'srv_physio',
      serviceName: 'Physiotherapy Session',
      durationMinutes: 45,
      priceCents: 6000,
      depositAmountCents: 1500,
      depositPaid: true,
      paymentMethod: 'innbucks',
      providerId: 'prv_farai',
      providerName: 'Farai Nyathi',
      status: 'booked',
      createdAt: `${lastWeek}T16:05:00Z`,
      history: [
        {
          id: 'h_103_1',
          timestamp: `${lastWeek}T16:05:00Z`,
          actor: 'Tariro Dube',
          action: 'Created booking',
          detail: 'Paid $15 deposit via Dischub (InnBucks)',
        },
        {
          id: 'h_103_2',
          timestamp: `${yesterday}T10:30:00Z`,
          actor: 'Remindwell',
          action: 'Sent 24h reminder',
          detail: 'Delivered via WhatsApp',
        },
      ],
    },
    {
      id: 'apt_104',
      refCode: 'RW-8404',
      confirmToken: 'tok_demo_noshow',
      branchId: branch.id,
      date: today,
      startTime: '11:30',
      endTime: '12:00',
      patientId: 'pat_7',
      patientName: 'Tatenda Zvobgo',
      patientPhone: '+263 77 618 2299',
      patientEmail: 'tatenda.zvobgo@gmail.com',
      serviceId: 'srv_gp',
      serviceName: 'GP Consultation',
      durationMinutes: 30,
      priceCents: 4500,
      providerId: 'prv_tendai',
      providerName: 'Dr. Tendai Moyo',
      status: 'no_show',
      createdAt: `${lastWeek}T09:10:00Z`,
      history: [
        {
          id: 'h_104_1',
          timestamp: `${lastWeek}T09:10:00Z`,
          actor: 'Patient',
          action: 'Booked online',
          detail: 'Booked via public link',
        },
        {
          id: 'h_104_2',
          timestamp: `${today}T11:45:00Z`,
          actor: 'Tariro Dube',
          action: 'Marked no-show',
          detail: 'No answer after two follow-up calls',
        },
      ],
    },
    {
      id: 'apt_105',
      refCode: 'RW-8405',
      confirmToken: 'tok_demo_rescheduled',
      branchId: branch.id,
      date: today,
      startTime: '14:00',
      endTime: '14:30',
      patientId: 'pat_6',
      patientName: 'Vimbai Chigumba',
      patientPhone: '+263 71 450 6723',
      patientEmail: 'vimbai.c@icloud.com',
      serviceId: 'srv_paed',
      serviceName: 'Paediatric Wellness Check',
      durationMinutes: 30,
      priceCents: 5000,
      providerId: 'prv_claire',
      providerName: 'Dr. Claire Sibanda',
      status: 'rescheduled',
      createdAt: `${twoWeeksAgo}T11:00:00Z`,
      history: [
        {
          id: 'h_105_1',
          timestamp: `${yesterday}T13:15:00Z`,
          actor: 'Patient',
          action: 'Rescheduled',
          detail: 'Moved from 11:00 to 14:00 via patient link',
        },
      ],
    },
    {
      id: 'apt_106',
      refCode: 'RW-8406',
      confirmToken: 'tok_demo_cancelled',
      branchId: branch.id,
      date: today,
      startTime: '15:00',
      endTime: '15:45',
      patientId: 'pat_2',
      patientName: 'Tinashe Gumbo',
      patientPhone: '+263 71 892 3304',
      patientEmail: 'tgumbo@zimmail.co.zw',
      serviceId: 'srv_dental',
      serviceName: 'Dental Checkup & Clean',
      durationMinutes: 45,
      priceCents: 7500,
      providerId: 'prv_rumbidzai',
      providerName: 'Dr. Rumbidzai Chikwanda',
      status: 'cancelled',
      createdAt: `${lastWeek}T12:00:00Z`,
      history: [
        {
          id: 'h_106_1',
          timestamp: `${yesterday}T17:10:00Z`,
          actor: 'Patient',
          action: 'Cancelled via link',
          detail: 'Slot opened for manual backfill',
        },
      ],
    },
    {
      id: 'apt_107',
      refCode: 'RW-8407',
      confirmToken: 'tok_demo_evening',
      branchId: branch.id,
      date: today,
      startTime: '16:00',
      endTime: '16:15',
      patientId: 'pat_8',
      patientName: 'Nokuthula Mpofu',
      patientPhone: '+263 78 721 5531',
      patientEmail: 'noku.mpofu@gmail.com',
      serviceId: 'srv_followup',
      serviceName: 'Lab Review & Follow-up',
      durationMinutes: 15,
      priceCents: 2500,
      providerId: 'prv_tendai',
      providerName: 'Dr. Tendai Moyo',
      status: 'confirmed',
      createdAt: `${yesterday}T09:00:00Z`,
      history: [],
    },
    {
      id: 'apt_201',
      refCode: 'RW-8411',
      confirmToken: 'tok_tmrw_1',
      branchId: branch.id,
      date: tomorrow,
      startTime: '09:00',
      endTime: '09:30',
      patientId: 'pat_5',
      patientName: 'Anesu Makoni',
      patientPhone: '+263 77 912 4407',
      patientEmail: 'anesu.makoni@gmail.com',
      serviceId: 'srv_gp',
      serviceName: 'GP Consultation',
      durationMinutes: 30,
      priceCents: 4500,
      providerId: 'prv_tendai',
      providerName: 'Dr. Tendai Moyo',
      status: 'booked',
      createdAt: `${yesterday}T15:00:00Z`,
      history: [],
    },
    {
      id: 'apt_202',
      refCode: 'RW-8412',
      confirmToken: 'tok_tmrw_2',
      branchId: branch.id,
      date: tomorrow,
      startTime: '10:30',
      endTime: '11:15',
      patientId: 'pat_1',
      patientName: 'Chipo Marufu',
      patientPhone: '+263 77 241 8810',
      patientEmail: 'chipo.marufu@gmail.com',
      serviceId: 'srv_dental',
      serviceName: 'Dental Checkup & Clean',
      durationMinutes: 45,
      priceCents: 7500,
      depositAmountCents: 2000,
      depositPaid: true,
      paymentMethod: 'omari',
      providerId: 'prv_rumbidzai',
      providerName: 'Dr. Rumbidzai Chikwanda',
      status: 'confirmed',
      createdAt: `${yesterday}T16:10:00Z`,
      history: [],
    },
    {
      id: 'apt_203',
      refCode: 'RW-8413',
      confirmToken: 'tok_tmrw_3',
      branchId: branch.id,
      date: tomorrow,
      startTime: '14:15',
      endTime: '15:00',
      patientId: 'pat_4',
      patientName: 'Simbarashe Ncube',
      patientPhone: '+263 78 334 9021',
      patientEmail: 'simba.ncube@gmail.com',
      serviceId: 'srv_physio',
      serviceName: 'Physiotherapy Session',
      durationMinutes: 45,
      priceCents: 6000,
      providerId: 'prv_farai',
      providerName: 'Farai Nyathi',
      status: 'cancelled',
      createdAt: `${lastWeek}T10:00:00Z`,
      history: [],
    },
    {
      id: 'apt_301',
      refCode: 'RW-8420',
      confirmToken: 'tok_fut_1',
      branchId: branch.id,
      date: day2,
      startTime: '09:15',
      endTime: '09:45',
      patientId: 'pat_6',
      patientName: 'Vimbai Chigumba',
      patientPhone: '+263 71 450 6723',
      patientEmail: 'vimbai.c@icloud.com',
      serviceId: 'srv_paed',
      serviceName: 'Paediatric Wellness Check',
      durationMinutes: 30,
      priceCents: 5000,
      providerId: 'prv_claire',
      providerName: 'Dr. Claire Sibanda',
      status: 'confirmed',
      createdAt: `${yesterday}T11:30:00Z`,
      history: [],
    },
    {
      id: 'apt_302',
      refCode: 'RW-8421',
      confirmToken: 'tok_fut_2',
      branchId: branch.id,
      date: day3,
      startTime: '11:00',
      endTime: '11:45',
      patientId: 'pat_2',
      patientName: 'Tinashe Gumbo',
      patientPhone: '+263 71 892 3304',
      patientEmail: 'tgumbo@zimmail.co.zw',
      serviceId: 'srv_physio',
      serviceName: 'Physiotherapy Session',
      durationMinutes: 45,
      priceCents: 6000,
      providerId: 'prv_farai',
      providerName: 'Farai Nyathi',
      status: 'booked',
      createdAt: `${today}T06:20:00Z`,
      history: [],
    },
    {
      id: 'apt_303',
      refCode: 'RW-8422',
      confirmToken: 'tok_fut_3',
      branchId: branch.id,
      date: day5,
      startTime: '14:30',
      endTime: '15:00',
      patientId: 'pat_8',
      patientName: 'Nokuthula Mpofu',
      patientPhone: '+263 78 721 5531',
      patientEmail: 'noku.mpofu@gmail.com',
      serviceId: 'srv_gp',
      serviceName: 'GP Consultation',
      durationMinutes: 30,
      priceCents: 4500,
      providerId: 'prv_tendai',
      providerName: 'Dr. Tendai Moyo',
      status: 'booked',
      createdAt: `${today}T07:00:00Z`,
      history: [],
    },
    {
      id: 'apt_304',
      refCode: 'RW-8423',
      confirmToken: 'tok_fut_4',
      branchId: branch.id,
      date: day7,
      startTime: '10:00',
      endTime: '10:45',
      patientId: 'pat_3',
      patientName: 'Rutendo Mashingaidze',
      patientPhone: '+263 77 509 1142',
      patientEmail: 'rutendo.m@outlook.com',
      serviceId: 'srv_dental',
      serviceName: 'Dental Checkup & Clean',
      durationMinutes: 45,
      priceCents: 7500,
      depositAmountCents: 2000,
      depositPaid: true,
      paymentMethod: 'zimswitch',
      providerId: 'prv_rumbidzai',
      providerName: 'Dr. Rumbidzai Chikwanda',
      status: 'confirmed',
      createdAt: `${today}T07:10:00Z`,
      history: [],
    },
  ];

  const transactions: DischubTransaction[] = [
    {
      id: 'tx_101',
      tenantId,
      reference: 'DH-290184',
      appointmentId: 'apt_102',
      appointmentRef: 'RW-8402',
      patientName: 'Rutendo Mashingaidze',
      patientPhone: '+263 77 509 1142',
      serviceName: 'Dental Checkup & Clean (Deposit)',
      amountCents: 2000,
      gatewayFeeCents: 45,
      currency: 'USD',
      method: 'ecocash',
      status: 'paid',
      payerAccount: '077 509 1142',
      createdAt: `${yesterday}T14:22:00Z`,
    },
    {
      id: 'tx_102',
      tenantId,
      reference: 'DH-290192',
      appointmentId: 'apt_103',
      appointmentRef: 'RW-8403',
      patientName: 'Simbarashe Ncube',
      patientPhone: '+263 78 334 9021',
      serviceName: 'Physiotherapy Session (Deposit)',
      amountCents: 1500,
      gatewayFeeCents: 34,
      currency: 'USD',
      method: 'innbucks',
      status: 'paid',
      payerAccount: '078 334 9021',
      createdAt: `${yesterday}T16:08:00Z`,
    },
    {
      id: 'tx_103',
      tenantId,
      reference: 'DH-290215',
      appointmentId: 'apt_202',
      appointmentRef: 'RW-8412',
      patientName: 'Chipo Marufu',
      patientPhone: '+263 77 241 8810',
      serviceName: 'Dental Checkup & Clean (Deposit)',
      amountCents: 2000,
      gatewayFeeCents: 45,
      currency: 'USD',
      method: 'omari',
      status: 'paid',
      payerAccount: '077 241 8810',
      createdAt: `${today}T07:40:00Z`,
    },
    {
      id: 'tx_104',
      tenantId,
      reference: 'DH-290229',
      appointmentId: 'apt_304',
      appointmentRef: 'RW-8423',
      patientName: 'Rutendo Mashingaidze',
      patientPhone: '+263 77 509 1142',
      serviceName: 'Dental Checkup & Clean (Full Fee)',
      amountCents: 7500,
      gatewayFeeCents: 169,
      currency: 'USD',
      method: 'zimswitch',
      status: 'paid',
      payerAccount: 'ZimSwitch •••• 4821',
      createdAt: `${today}T08:15:00Z`,
    },
    {
      id: 'tx_105',
      tenantId,
      reference: 'DH-290241',
      patientName: 'Tinashe Gumbo',
      patientPhone: '+263 71 892 3304',
      serviceName: 'Dental Deposit Request',
      amountCents: 2000,
      gatewayFeeCents: 45,
      currency: 'USD',
      method: 'onemoney',
      status: 'pending',
      payerAccount: '071 892 3304',
      createdAt: `${today}T09:05:00Z`,
    },
    {
      id: 'tx_106',
      tenantId,
      reference: 'DH-290177',
      patientName: 'Vimbai Chigumba',
      patientPhone: '+263 71 450 6723',
      serviceName: 'Paediatric Wellness Check',
      amountCents: 5000,
      gatewayFeeCents: 113,
      currency: 'USD',
      method: 'visa',
      status: 'paid',
      payerAccount: 'Visa •••• 8910',
      createdAt: `${lastWeek}T11:20:00Z`,
    },
  ];

  return {
    branch,
    services,
    providers,
    availability: providers.map((p) => ({ providerId: p.id, weekly: defaultWeek() })),
    timeOff: [
      {
        id: 'to_1',
        providerId: 'prv_rumbidzai',
        startDate: addDays(today, 10),
        endDate: addDays(today, 12),
        reason: 'Zimbabwe Dental Association Conference',
      },
      {
        id: 'to_2',
        providerId: 'prv_farai',
        startDate: addDays(today, 18),
        endDate: addDays(today, 19),
        reason: 'Annual leave',
      },
    ],
    reminderSequences: defaultReminders(branch.name, branch.address),
    team: [
      {
        id: 'tm_1',
        name: 'Nyasha Gondo',
        email: 'nyasha@avondaleclinic.co.zw',
        role: 'admin',
        status: 'active',
        invitedAt: twoWeeksAgo,
      },
      {
        id: 'tm_2',
        name: 'Tariro Dube',
        email: 'reception@avondaleclinic.co.zw',
        role: 'reception',
        status: 'active',
        invitedAt: twoWeeksAgo,
      },
      {
        id: 'tm_3',
        name: 'Dr. Tendai Moyo',
        email: 'tendai.moyo@avondaleclinic.co.zw',
        role: 'provider',
        status: 'active',
        invitedAt: twoWeeksAgo,
      },
    ],
    calendarConnection: { connected: false, provider: 'google' },
    dischubConfig: {
      enabled: true,
      mode: 'live',
      merchantId: 'DH-ZW-AVN-0194',
      merchantName: 'Avondale Medical & Dental',
      settlementCurrency: 'USD',
      settlementAccount: 'Stanbic ZW · •••• 4410',
      enabledMethods: [...ALL_METHODS],
      autoCaptureDeposit: true,
    },
    transactions,
    patients,
    appointments,
  };
}

export function buildQuickTenantWorkspace(params: {
  tenantId: string;
  orgName: string;
  branchName: string;
  slug: string;
  address: string;
  phone: string;
  brandColor: string;
  leadDoctor: string;
  leadRole: string;
  ownerEmail: string;
}): TenantWorkspace {
  const today = getTodayISO();
  const tomorrow = addDays(today, 1);
  const yesterday = addDays(today, -1);

  const initials = params.leadDoctor
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const branch: Branch = {
    id: `br_${params.slug}`,
    orgName: params.orgName,
    name: params.branchName,
    slug: params.slug,
    timezone: 'Africa/Harare',
    address: params.address,
    phone: params.phone,
    brandColor: params.brandColor,
  };

  const providerId = `prv_${params.slug}_1`;
  const providers: Provider[] = [
    {
      id: providerId,
      name: params.leadDoctor,
      role: params.leadRole,
      initials: initials || 'MD',
      email: params.ownerEmail,
      active: true,
    },
  ];

  const svc1Id = `srv_${params.slug}_1`;
  const svc2Id = `srv_${params.slug}_2`;
  const services: Service[] = [
    {
      id: svc1Id,
      slug: 'specialist-consultation',
      name: 'Specialist Consultation',
      description: 'Initial 30-minute diagnostic assessment and care plan.',
      durationMinutes: 30,
      priceCents: 6500,
      currency: 'USD',
      providerIds: [providerId],
      requireDeposit: true,
      depositAmountCents: 2000,
      active: true,
    },
    {
      id: svc2Id,
      slug: 'follow-up-review',
      name: 'Follow-Up Review',
      description: 'Routine 15-minute progress check and prescription renewal.',
      durationMinutes: 15,
      priceCents: 3000,
      currency: 'USD',
      providerIds: [providerId],
      requireDeposit: false,
      depositAmountCents: 0,
      active: true,
    },
  ];

  const patId = `pat_${params.slug}_1`;
  const patients: Patient[] = [
    {
      id: patId,
      name: 'Kudzai Chikomo',
      phone: '+263 77 311 2240',
      email: 'kudzai.c@gmail.com',
      lastVisitDate: yesterday,
      totalVisits: 3,
      noShowCount: 0,
      notes: [],
    },
    {
      id: `pat_${params.slug}_2`,
      name: 'Munashe Ndlovu',
      phone: '+263 78 902 1173',
      email: 'munashe.n@outlook.com',
      lastVisitDate: null,
      totalVisits: 1,
      noShowCount: 0,
      notes: [],
    },
  ];

  const appointments: Appointment[] = [
    {
      id: `apt_${params.slug}_1`,
      refCode: `RW-${Math.floor(4000 + Math.random() * 4000)}`,
      confirmToken: `tok_${params.slug}_1`,
      branchId: branch.id,
      date: today,
      startTime: '09:00',
      endTime: '09:30',
      patientId: patId,
      patientName: 'Kudzai Chikomo',
      patientPhone: '+263 77 311 2240',
      patientEmail: 'kudzai.c@gmail.com',
      serviceId: svc1Id,
      serviceName: 'Specialist Consultation',
      durationMinutes: 30,
      priceCents: 6500,
      depositAmountCents: 2000,
      depositPaid: true,
      paymentMethod: 'ecocash',
      providerId,
      providerName: params.leadDoctor,
      status: 'confirmed',
      createdAt: `${yesterday}T11:00:00Z`,
      history: [
        {
          id: `h_${params.slug}_1`,
          timestamp: `${yesterday}T11:00:00Z`,
          actor: 'Patient',
          action: 'Booked online',
          detail: 'Deposit paid via Dischub (EcoCash)',
        },
      ],
    },
    {
      id: `apt_${params.slug}_2`,
      refCode: `RW-${Math.floor(4000 + Math.random() * 4000)}`,
      confirmToken: `tok_${params.slug}_2`,
      branchId: branch.id,
      date: tomorrow,
      startTime: '10:30',
      endTime: '11:00',
      patientId: `pat_${params.slug}_2`,
      patientName: 'Munashe Ndlovu',
      patientPhone: '+263 78 902 1173',
      serviceId: svc1Id,
      serviceName: 'Specialist Consultation',
      durationMinutes: 30,
      priceCents: 6500,
      providerId,
      providerName: params.leadDoctor,
      status: 'booked',
      createdAt: `${today}T07:15:00Z`,
      history: [],
    },
  ];

  const transactions: DischubTransaction[] = [
    {
      id: `tx_${params.slug}_1`,
      tenantId: params.tenantId,
      reference: `DH-${Math.floor(300000 + Math.random() * 600000)}`,
      appointmentId: appointments[0].id,
      appointmentRef: appointments[0].refCode,
      patientName: 'Kudzai Chikomo',
      patientPhone: '+263 77 311 2240',
      serviceName: 'Specialist Consultation (Deposit)',
      amountCents: 2000,
      gatewayFeeCents: 45,
      currency: 'USD',
      method: 'ecocash',
      status: 'paid',
      payerAccount: '077 311 2240',
      createdAt: `${yesterday}T11:02:00Z`,
    },
  ];

  return {
    branch,
    services,
    providers,
    availability: [{ providerId, weekly: defaultWeek() }],
    timeOff: [],
    reminderSequences: defaultReminders(branch.name, branch.address),
    team: [
      {
        id: `tm_${params.slug}_1`,
        name: params.leadDoctor,
        email: params.ownerEmail,
        role: 'admin',
        status: 'active',
        invitedAt: yesterday,
      },
    ],
    calendarConnection: { connected: false, provider: 'google' },
    dischubConfig: {
      enabled: true,
      mode: 'live',
      merchantId: `DH-ZW-${params.slug.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 8999)}`,
      merchantName: params.branchName,
      settlementCurrency: 'USD',
      settlementAccount: 'FBC Bank ZW · •••• 7721',
      enabledMethods: [...ALL_METHODS],
      autoCaptureDeposit: true,
    },
    transactions,
    patients,
    appointments,
  };
}

export function buildSeedStore(): MultiTenantStore {
  const today = getTodayISO();

  const tenants: Tenant[] = [
    {
      id: 'tnt_avondale',
      orgName: 'Avondale Medical & Dental',
      slug: 'avondale-main',
      city: 'Harare',
      country: 'Zimbabwe',
      ownerName: 'Nyasha Gondo',
      ownerEmail: 'nyasha@avondaleclinic.co.zw',
      plan: 'growth',
      status: 'active',
      monthlyFeeCents: PLAN_FEES.growth,
      brandColor: '#0f766e',
      branchCount: 2,
      dischubEnabled: true,
      createdAt: addDays(today, -120),
    },
    {
      id: 'tnt_borrowdale',
      orgName: 'Borrowdale Specialist Care',
      slug: 'borrowdale-care',
      city: 'Harare',
      country: 'Zimbabwe',
      ownerName: 'Dr. Takudzwa Mutsvangwa',
      ownerEmail: 'director@borrowdalecare.co.zw',
      plan: 'enterprise',
      status: 'active',
      monthlyFeeCents: PLAN_FEES.enterprise,
      brandColor: '#3730a3',
      branchCount: 4,
      dischubEnabled: true,
      createdAt: addDays(today, -95),
    },
    {
      id: 'tnt_bulawayo',
      orgName: 'Bulawayo Smile Studio',
      slug: 'bulawayo-smile',
      city: 'Bulawayo',
      country: 'Zimbabwe',
      ownerName: 'Dr. Sibusiso Khumalo',
      ownerEmail: 'desk@bulawayosmile.co.zw',
      plan: 'starter',
      status: 'active',
      monthlyFeeCents: PLAN_FEES.starter,
      brandColor: '#be123c',
      branchCount: 1,
      dischubEnabled: true,
      createdAt: addDays(today, -42),
    },
    {
      id: 'tnt_vicfalls',
      orgName: 'Victoria Falls Wellness Clinic',
      slug: 'vicfalls-wellness',
      city: 'Victoria Falls',
      country: 'Zimbabwe',
      ownerName: 'Dr. Lindiwe Mhlanga',
      ownerEmail: 'care@vicfallswellness.co.zw',
      plan: 'growth',
      status: 'trial',
      monthlyFeeCents: PLAN_FEES.growth,
      brandColor: '#047857',
      branchCount: 1,
      dischubEnabled: true,
      createdAt: addDays(today, -9),
    },
  ];

  const workspaces: Record<string, TenantWorkspace> = {
    tnt_avondale: buildAvondaleWorkspace('tnt_avondale'),
    tnt_borrowdale: buildQuickTenantWorkspace({
      tenantId: 'tnt_borrowdale',
      orgName: 'Borrowdale Specialist Care',
      branchName: 'Borrowdale Specialist Care',
      slug: 'borrowdale-care',
      address: '18 Borrowdale Rd, Sam Levy Wing, Harare',
      phone: '+263 24 288 3102',
      brandColor: '#3730a3',
      leadDoctor: 'Dr. Takudzwa Mutsvangwa',
      leadRole: 'Cardiology & Internal Medicine',
      ownerEmail: 'director@borrowdalecare.co.zw',
    }),
    tnt_bulawayo: buildQuickTenantWorkspace({
      tenantId: 'tnt_bulawayo',
      orgName: 'Bulawayo Smile Studio',
      branchName: 'Bulawayo Smile Studio',
      slug: 'bulawayo-smile',
      address: '104 Josiah Tongogara St, Bulawayo',
      phone: '+263 29 226 4490',
      brandColor: '#be123c',
      leadDoctor: 'Dr. Sibusiso Khumalo',
      leadRole: 'Cosmetic & Restorative Dentistry',
      ownerEmail: 'desk@bulawayosmile.co.zw',
    }),
    tnt_vicfalls: buildQuickTenantWorkspace({
      tenantId: 'tnt_vicfalls',
      orgName: 'Victoria Falls Wellness Clinic',
      branchName: 'Victoria Falls Wellness Clinic',
      slug: 'vicfalls-wellness',
      address: '27 Parkway Drive, Victoria Falls',
      phone: '+263 83 284 5100',
      brandColor: '#047857',
      leadDoctor: 'Dr. Lindiwe Mhlanga',
      leadRole: 'Family & Travel Medicine',
      ownerEmail: 'care@vicfallswellness.co.zw',
    }),
  };

  return {
    activeTenantId: 'tnt_avondale',
    tenants,
    workspaces,
    platformPolicy: {
      platformFeePct: 2.25,
      defaultCurrency: 'USD',
      globalMethods: [...ALL_METHODS],
      autoSettlementWindow: 't_plus_1',
      webhookEndpoint: 'https://api.remindwell.app/webhooks/dischub',
    },
    demoRequests: [],
  };
}

let cachedStore: MultiTenantStore | null = null;

export function loadServerStore(): MultiTenantStore {
  if (cachedStore) return cachedStore;

  try {
    if (STORE_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as MultiTenantStore;
      if (parsed.tenants && parsed.workspaces && parsed.activeTenantId) {
        if (!Array.isArray(parsed.demoRequests)) parsed.demoRequests = [];
        cachedStore = parsed;
        return cachedStore;
      }
    }
  } catch {
    // Fall back cleanly to a fresh seed if unreadable
  }

  const seeded = buildSeedStore();
  saveServerStore(seeded);
  return seeded;
}

export function saveServerStore(store: MultiTenantStore): void {
  cachedStore = store;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) return;
    const tmpFile = path.resolve(DATA_DIR, `remindwell-store.${process.pid}.tmp`);
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch {
    // Keep in-memory store authoritative even if disk write fails
  }
}

export function resetServerStore(): MultiTenantStore {
  const seeded = buildSeedStore();
  saveServerStore(seeded);
  return seeded;
}

export function getWorkspaceForTenant(
  store: MultiTenantStore,
  tenantId?: string
): { tenantId: string; workspace: TenantWorkspace } {
  const resolvedId =
    tenantId && store.workspaces[tenantId] ? tenantId : store.activeTenantId;
  const workspace =
    store.workspaces[resolvedId] ?? Object.values(store.workspaces)[0];
  return { tenantId: resolvedId, workspace };
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

export function generateRefCode(): string {
  return `RW-${crypto.randomInt(1000, 9999)}`;
}

export function generateDischubRef(): string {
  return `DH-${crypto.randomInt(300000, 999999)}`;
}

export function computeSlotsForDate(
  ws: TenantWorkspace,
  service: Service,
  providerId: string,
  dateISO: string
): TimeSlot[] {
  const dayKey = getDayKeyFromISO(dateISO);
  const candidateProviderIds =
    providerId === 'any'
      ? service.providerIds.filter((pid) =>
          ws.providers.some((p) => p.id === pid && p.active)
        )
      : [providerId];

  const slotsMap = new Map<string, TimeSlot>();

  for (const pid of candidateProviderIds) {
    const provider = ws.providers.find((p) => p.id === pid);
    if (!provider || !provider.active) continue;

    const isOff = ws.timeOff.some(
      (to) => to.providerId === pid && dateISO >= to.startDate && dateISO <= to.endDate
    );
    if (isOff) continue;

    const avail = ws.availability.find((a) => a.providerId === pid);
    const ranges = avail?.weekly[dayKey] ?? [];

    const takenAppointments = ws.appointments.filter(
      (a) =>
        a.date === dateISO &&
        a.providerId === pid &&
        a.status !== 'cancelled' &&
        a.status !== 'no_show'
    );

    for (const range of ranges) {
      const [sh, sm] = range.start.split(':').map(Number);
      const [eh, em] = range.end.split(':').map(Number);
      const startTotal = sh * 60 + sm;
      const endTotal = eh * 60 + em;

      for (let cursor = startTotal; cursor + service.durationMinutes <= endTotal; cursor += 15) {
        const slotStart = `${String(Math.floor(cursor / 60)).padStart(2, '0')}:${String(
          cursor % 60
        ).padStart(2, '0')}`;
        const slotEnd = addMinutesToHHMM(slotStart, service.durationMinutes);

        const overlaps = takenAppointments.some((apt) => {
          return !(slotEnd <= apt.startTime || slotStart >= apt.endTime);
        });

        const existing = slotsMap.get(slotStart);
        if (!existing || (!existing.available && !overlaps)) {
          slotsMap.set(slotStart, {
            startTime: slotStart,
            endTime: slotEnd,
            available: !overlaps,
            providerId: provider.id,
            providerName: provider.name,
          });
        }
      }
    }
  }

  return Array.from(slotsMap.values()).sort((a, b) => a.startTime.localeCompare(b.startTime));
}
