import {
  type AlternativeSlot,
  type Appointment,
  type AppointmentStatus,
  type Branch,
  type CalendarConnection,
  type ConfirmTokenPayload,
  type DayKey,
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
import {
  addDays,
  addMinutesToHHMM,
  getDayKeyFromISO,
  getTodayISO,
  slugify,
} from '../utils/format';

const STORAGE_KEY = 'remindwell_multitenant_v2';

interface TenantWorkspace {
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

interface MultiTenantStore {
  activeTenantId: string;
  tenants: Tenant[];
  workspaces: Record<string, TenantWorkspace>;
  platformPolicy: PlatformDischubPolicy;
}

const PLAN_FEES: Record<TenantPlan, number> = {
  starter: 4900,
  growth: 12900,
  enterprise: 29900,
};

const ALL_METHODS: DischubPaymentMethod[] = [
  'ecocash',
  'innbucks',
  'onemoney',
  'omari',
  'zimswitch',
  'visa',
  'mastercard',
];

function defaultWeek(): Record<DayKey, Array<{ start: string; end: string }>> {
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
      avatarUrl: '/src/assets/images/portrait_dr_tendai_1796357753146.jpg',
      active: true,
    },
    {
      id: 'prv_rumbidzai',
      name: 'Dr. Rumbidzai Chikwanda',
      role: 'Dental Surgeon',
      initials: 'RC',
      email: 'rumbidzai@avondaleclinic.co.zw',
      avatarUrl: '/src/assets/images/portrait_dr_rumbidzai_1796357755004.jpg',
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

function buildQuickTenantWorkspace(params: {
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
      enabledMethods: ['ecocash', 'innbucks', 'onemoney', 'omari', 'zimswitch', 'visa', 'mastercard'],
      autoCaptureDeposit: true,
    },
    transactions,
    patients,
    appointments,
  };
}

function buildSeedStore(): MultiTenantStore {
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
  };
}

function loadStore(): MultiTenantStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MultiTenantStore;
      if (parsed.tenants && parsed.workspaces && parsed.activeTenantId) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const seed = buildSeedStore();
  saveStore(seed);
  return seed;
}

function saveStore(store: MultiTenantStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

function getActiveWorkspace(store: MultiTenantStore): TenantWorkspace {
  return store.workspaces[store.activeTenantId] ?? Object.values(store.workspaces)[0];
}

function findWorkspaceBySlug(store: MultiTenantStore, slug?: string): {
  tenantId: string;
  workspace: TenantWorkspace;
} {
  if (slug) {
    for (const [tid, ws] of Object.entries(store.workspaces)) {
      if (ws.branch.slug === slug) {
        return { tenantId: tid, workspace: ws };
      }
    }
  }
  return { tenantId: store.activeTenantId, workspace: getActiveWorkspace(store) };
}

const delay = (ms = 90) => new Promise((resolve) => setTimeout(resolve, ms));

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function generateRefCode(): string {
  return `RW-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateDischubRef(): string {
  return `DH-${Math.floor(300000 + Math.random() * 699999)}`;
}

function computeSlotsForDate(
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

export const remindwellApi = {
  simulateNextFailure: false,

  // --- Multi-tenant context & Super Admin ---
  async getTenantContext(): Promise<{
    activeTenant: Tenant;
    tenants: Tenant[];
    branch: Branch;
  }> {
    await delay(50);
    const store = loadStore();
    const activeTenant =
      store.tenants.find((t) => t.id === store.activeTenantId) ?? store.tenants[0];
    const ws = getActiveWorkspace(store);
    return { activeTenant, tenants: store.tenants, branch: ws.branch };
  },

  async setActiveTenant(tenantId: string): Promise<Tenant> {
    await delay(60);
    const store = loadStore();
    const found = store.tenants.find((t) => t.id === tenantId);
    if (!found) throw new Error('Tenant organization not found');
    store.activeTenantId = found.id;
    saveStore(store);
    return found;
  },

  async getSuperAdminOverview(): Promise<SuperAdminOverview> {
    await delay(100);
    const store = loadStore();
    const allTx: Array<DischubTransaction & { tenantName: string }> = [];
    let totalBookings = 0;

    for (const tenant of store.tenants) {
      const ws = store.workspaces[tenant.id];
      if (!ws) continue;
      totalBookings += ws.appointments.length + (tenant.plan === 'enterprise' ? 240 : tenant.plan === 'growth' ? 145 : 70);
      for (const tx of ws.transactions) {
        allTx.push({ ...tx, tenantName: tenant.orgName });
      }
    }

    allTx.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const paidTx = allTx.filter((t) => t.status === 'paid');
    const liveGmvCents = paidTx.reduce((sum, t) => sum + t.amountCents, 0);
    const baseGmvCents = 1482000; // $14,820 historical monthly volume
    const dischubGmvCents = baseGmvCents + liveGmvCents;
    const dischubFeesCents = Math.round(
      dischubGmvCents * (store.platformPolicy.platformFeePct / 100)
    );

    const activeTenants = store.tenants.filter((t) => t.status !== 'suspended');
    const mrrCents = activeTenants.reduce((sum, t) => sum + t.monthlyFeeCents, 0);
    const totalBranches = store.tenants.reduce((sum, t) => sum + t.branchCount, 0);

    return {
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
    };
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
    await delay(140);
    const store = loadStore();
    const cleanSlug = slugify(input.slug || input.orgName);
    if (store.tenants.some((t) => t.slug === cleanSlug)) {
      throw new Error(`Slug "${cleanSlug}" is already in use by another tenant.`);
    }

    const id = generateId('tnt');
    const tenant: Tenant = {
      id,
      orgName: input.orgName.trim(),
      slug: cleanSlug,
      city: input.city.trim(),
      country: 'Zimbabwe',
      ownerName: input.ownerName.trim(),
      ownerEmail: input.ownerEmail.trim(),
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
      address: input.address.trim() || `${input.city}, Zimbabwe`,
      phone: input.phone.trim() || '+263 24 200 1000',
      brandColor: tenant.brandColor,
      leadDoctor: tenant.ownerName,
      leadRole: 'Lead Clinician',
      ownerEmail: tenant.ownerEmail,
    });
    ws.dischubConfig.enabled = input.dischubEnabled;

    store.tenants.unshift(tenant);
    store.workspaces[id] = ws;
    saveStore(store);
    return tenant;
  },

  async updateTenant(
    tenantId: string,
    patch: Partial<{ status: TenantStatus; plan: TenantPlan; dischubEnabled: boolean }>
  ): Promise<Tenant> {
    await delay(100);
    const store = loadStore();
    const t = store.tenants.find((item) => item.id === tenantId);
    if (!t) throw new Error('Tenant not found');
    if (patch.status) t.status = patch.status;
    if (patch.plan) {
      t.plan = patch.plan;
      t.monthlyFeeCents = PLAN_FEES[patch.plan];
    }
    if (typeof patch.dischubEnabled === 'boolean') {
      t.dischubEnabled = patch.dischubEnabled;
      const ws = store.workspaces[tenantId];
      if (ws) ws.dischubConfig.enabled = patch.dischubEnabled;
    }
    saveStore(store);
    return { ...t };
  },

  async deleteTenant(tenantId: string): Promise<void> {
    await delay(100);
    const store = loadStore();
    if (store.tenants.length <= 1) {
      throw new Error('At least one active tenant must remain on the platform.');
    }
    store.tenants = store.tenants.filter((t) => t.id !== tenantId);
    delete store.workspaces[tenantId];
    if (store.activeTenantId === tenantId) {
      store.activeTenantId = store.tenants[0].id;
    }
    saveStore(store);
  },

  async updatePlatformPolicy(patch: Partial<PlatformDischubPolicy>): Promise<PlatformDischubPolicy> {
    await delay(100);
    const store = loadStore();
    store.platformPolicy = { ...store.platformPolicy, ...patch };
    saveStore(store);
    return store.platformPolicy;
  },

  // --- Branch ---
  async getBranch(slug?: string): Promise<Branch> {
    await delay(60);
    const store = loadStore();
    return findWorkspaceBySlug(store, slug).workspace.branch;
  },

  async updateBranch(updates: Partial<Branch>): Promise<Branch> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    ws.branch = { ...ws.branch, ...updates };
    const tenant = store.tenants.find((t) => t.id === store.activeTenantId);
    if (tenant) {
      if (updates.name) tenant.orgName = updates.name;
      if (updates.slug) tenant.slug = updates.slug;
      if (updates.brandColor) tenant.brandColor = updates.brandColor;
    }
    saveStore(store);
    return ws.branch;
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
    await delay(90);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const dayAppointments = ws.appointments
      .filter((a) => a.date === dateISO)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const unscheduled = dayAppointments.filter(
      (a) => a.status === 'cancelled' || a.status === 'no_show'
    );

    return {
      branch: ws.branch,
      appointments: dayAppointments,
      unscheduled,
      providers: ws.providers,
      services: ws.services,
      patients: ws.patients,
    };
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
    await delay(120);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const patient = ws.patients.find((p) => p.id === input.patientId);
    const service = ws.services.find((s) => s.id === input.serviceId);
    const provider = ws.providers.find((p) => p.id === input.providerId) ?? ws.providers[0];
    if (!patient || !service || !provider) {
      throw new Error('Select a valid patient, service, and provider.');
    }

    const refCode = generateRefCode();
    const depositPaid = Boolean(input.paymentMethod && service.requireDeposit);
    const apt: Appointment = {
      id: generateId('apt'),
      refCode,
      confirmToken: `tok_${Math.random().toString(36).slice(2, 11)}`,
      branchId: ws.branch.id,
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

    ws.appointments.push(apt);

    if (depositPaid && input.paymentMethod && service.depositAmountCents > 0) {
      const fee = Math.round(
        service.depositAmountCents * (store.platformPolicy.platformFeePct / 100)
      );
      ws.transactions.unshift({
        id: generateId('tx'),
        tenantId: store.activeTenantId,
        reference: generateDischubRef(),
        appointmentId: apt.id,
        appointmentRef: refCode,
        patientName: patient.name,
        patientPhone: patient.phone,
        serviceName: `${service.name} (Deposit)`,
        amountCents: service.depositAmountCents,
        gatewayFeeCents: fee,
        currency: ws.dischubConfig.settlementCurrency,
        method: input.paymentMethod,
        status: 'paid',
        payerAccount: patient.phone,
        createdAt: new Date().toISOString(),
      });
    }

    saveStore(store);
    return apt;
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
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    let list = [...ws.appointments];

    if (params?.startDate) list = list.filter((a) => a.date >= params.startDate!);
    if (params?.endDate) list = list.filter((a) => a.date <= params.endDate!);
    if (params?.status && params.status !== 'all') {
      list = list.filter((a) => a.status === params.status);
    }
    if (params?.providerId && params.providerId !== 'all') {
      list = list.filter((a) => a.providerId === params.providerId);
    }
    if (params?.serviceId && params.serviceId !== 'all') {
      list = list.filter((a) => a.serviceId === params.serviceId);
    }

    list.sort((a, b) =>
      a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)
    );

    return {
      appointments: list,
      providers: ws.providers,
      services: ws.services,
      patients: ws.patients,
      branch: ws.branch,
    };
  },

  async updateAppointmentStatus(
    appointmentId: string,
    status: AppointmentStatus,
    actor = 'Reception'
  ): Promise<Appointment> {
    await delay(120);
    if (this.simulateNextFailure) {
      this.simulateNextFailure = false;
      throw new Error('Network timeout — status change was rolled back.');
    }
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const apt = ws.appointments.find((a) => a.id === appointmentId);
    if (!apt) throw new Error('Appointment not found');

    const prevStatus = apt.status;
    apt.status = status;
    apt.history.unshift({
      id: generateId('h'),
      timestamp: new Date().toISOString(),
      actor,
      action: `Status changed to ${status.replace('_', ' ')}`,
      detail: `Updated from ${prevStatus.replace('_', ' ')} to ${status.replace('_', ' ')}`,
    });

    const patient = ws.patients.find((p) => p.id === apt.patientId);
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

    saveStore(store);
    return { ...apt };
  },

  async rescheduleAppointment(
    appointmentId: string,
    newDate: string,
    newStartTime: string,
    actor = 'Reception'
  ): Promise<Appointment> {
    await delay(120);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const apt = ws.appointments.find((a) => a.id === appointmentId);
    if (!apt) throw new Error('Appointment not found');

    const oldLabel = `${apt.date} at ${apt.startTime}`;
    apt.date = newDate;
    apt.startTime = newStartTime;
    apt.endTime = addMinutesToHHMM(newStartTime, apt.durationMinutes);
    apt.status = 'rescheduled';
    apt.history.unshift({
      id: generateId('h'),
      timestamp: new Date().toISOString(),
      actor,
      action: 'Rescheduled appointment',
      detail: `Moved from ${oldLabel} to ${newDate} at ${newStartTime}`,
    });

    saveStore(store);
    return { ...apt };
  },

  async resendConfirmLink(appointmentId: string): Promise<{ appointment: Appointment; confirmUrl: string }> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const apt = ws.appointments.find((a) => a.id === appointmentId);
    if (!apt) throw new Error('Appointment not found');

    apt.history.unshift({
      id: generateId('h'),
      timestamp: new Date().toISOString(),
      actor: 'Reception',
      action: 'Resent confirmation link',
      detail: `Sent via WhatsApp to ${apt.patientPhone}`,
    });

    saveStore(store);
    return {
      appointment: { ...apt },
      confirmUrl: `${window.location.origin}/c/${apt.confirmToken}`,
    };
  },

  async backfillSlot(params: {
    sourceAppointmentId: string;
    patientId: string;
  }): Promise<Appointment> {
    await delay(130);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const source = ws.appointments.find((a) => a.id === params.sourceAppointmentId);
    const patient = ws.patients.find((p) => p.id === params.patientId);
    if (!source || !patient) throw new Error('Slot or patient not found');

    const newApt: Appointment = {
      id: generateId('apt'),
      refCode: generateRefCode(),
      confirmToken: `tok_${Math.random().toString(36).slice(2, 10)}`,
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

    ws.appointments = ws.appointments.filter((a) => a.id !== source.id);
    ws.appointments.push(newApt);
    saveStore(store);
    return newApt;
  },

  // --- Patients ---
  async getPatients(): Promise<{
    patients: Patient[];
    appointments: Appointment[];
    transactions: DischubTransaction[];
  }> {
    await delay(90);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    return {
      patients: [...ws.patients].sort((a, b) => a.name.localeCompare(b.name)),
      appointments: ws.appointments,
      transactions: ws.transactions,
    };
  },

  async createPatient(input: { name: string; phone: string; email?: string }): Promise<Patient> {
    await delay(110);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const created: Patient = {
      id: generateId('pat'),
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email?.trim() || '',
      lastVisitDate: null,
      totalVisits: 0,
      noShowCount: 0,
      notes: [],
    };
    ws.patients.unshift(created);
    saveStore(store);
    return created;
  },

  async addPatientNote(patientId: string, content: string, author = 'Reception'): Promise<Patient> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const patient = ws.patients.find((p) => p.id === patientId);
    if (!patient) throw new Error('Patient not found');

    patient.notes.unshift({
      id: generateId('note'),
      author,
      content: content.trim(),
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    return { ...patient };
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
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);

    const paid = ws.transactions.filter((t) => t.status === 'paid');
    const pending = ws.transactions.filter((t) => t.status === 'pending');
    const refunded = ws.transactions.filter((t) => t.status === 'refunded');

    const totalCollectedCents = paid.reduce((s, t) => s + t.amountCents, 0);
    const totalFeesCents = paid.reduce((s, t) => s + t.gatewayFeeCents, 0);
    const pendingCents = pending.reduce((s, t) => s + t.amountCents, 0);
    const refundedCents = refunded.reduce((s, t) => s + t.amountCents, 0);

    return {
      config: ws.dischubConfig,
      transactions: ws.transactions,
      patients: ws.patients,
      services: ws.services,
      summary: {
        totalCollectedCents,
        pendingCents,
        refundedCents,
        netSettlementCents: Math.max(0, totalCollectedCents - totalFeesCents),
        totalFeesCents,
      },
    };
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
    await delay(150);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const fee = Math.round(input.amountCents * (store.platformPolicy.platformFeePct / 100));

    const tx: DischubTransaction = {
      id: generateId('tx'),
      tenantId: store.activeTenantId,
      reference: generateDischubRef(),
      patientName: input.patientName.trim(),
      patientPhone: input.patientPhone.trim(),
      serviceName: input.serviceName.trim(),
      amountCents: input.amountCents,
      gatewayFeeCents: fee,
      currency: ws.dischubConfig.settlementCurrency,
      method: input.method,
      status: input.status ?? 'paid',
      payerAccount: input.payerAccount.trim() || input.patientPhone.trim(),
      createdAt: new Date().toISOString(),
    };

    ws.transactions.unshift(tx);
    saveStore(store);
    return tx;
  },

  async refundDischubTransaction(txId: string): Promise<DischubTransaction> {
    await delay(120);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const tx = ws.transactions.find((t) => t.id === txId);
    if (!tx) throw new Error('Transaction not found');
    tx.status = 'refunded';
    saveStore(store);
    return { ...tx };
  },

  async saveDischubConfig(config: DischubConfig): Promise<DischubConfig> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    ws.dischubConfig = config;
    const tenant = store.tenants.find((t) => t.id === store.activeTenantId);
    if (tenant) tenant.dischubEnabled = config.enabled;
    saveStore(store);
    return config;
  },

  // --- Reports ---
  async getReports(startDate: string, endDate: string): Promise<ReportsData> {
    await delay(110);
    const store = loadStore();
    const ws = getActiveWorkspace(store);

    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    const spanDays = Math.max(7, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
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
      const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return { week: label, ...item };
    });

    const totalBookings =
      weekly.reduce((acc, w) => acc + w.bookings, 0) + ws.appointments.length;
    const avgConfirmation = Math.round(
      weekly.reduce((acc, w) => acc + w.confirmationRate, 0) / weekly.length
    );
    const avgNoShow = Number(
      (weekly.reduce((acc, w) => acc + w.noShowRate, 0) / weekly.length).toFixed(1)
    );
    const totalRevenueRecoveredCents =
      weekly.reduce((acc, w) => acc + w.revenueRecovered, 0) * 100;

    const topNoShowPatients = ws.patients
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
      .sort((a, b) => b.noShowCount - a.noShowCount || b.noShowRate - a.noShowRate);

    const providerStats = ws.providers.map((prv, idx) => {
      const base = [
        { total: 118, confirmed: 110, attended: 105, noShows: 4 },
        { total: 92, confirmed: 87, attended: 84, noShows: 3 },
        { total: 78, confirmed: 68, attended: 65, noShows: 6 },
        { total: 84, confirmed: 79, attended: 76, noShows: 3 },
      ][idx % 4];
      const liveCount = ws.appointments.filter((a) => a.providerId === prv.id).length;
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
        confirmationRate: Math.round((confirmedCount / Math.max(1, totalBookingsPrv)) * 100),
      };
    });

    return {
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
    };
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
    await delay(90);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    return {
      branch: ws.branch,
      services: ws.services,
      providers: ws.providers,
      availability: ws.availability,
      timeOff: ws.timeOff,
      reminderSequences: ws.reminderSequences,
      team: ws.team,
      calendarConnection: ws.calendarConnection,
      dischubConfig: ws.dischubConfig,
    };
  },

  async saveService(
    service: Omit<Service, 'id' | 'slug'> & { id?: string; slug?: string }
  ): Promise<Service> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    if (service.id) {
      const idx = ws.services.findIndex((s) => s.id === service.id);
      if (idx !== -1) {
        ws.services[idx] = {
          ...ws.services[idx],
          ...service,
          slug: service.slug || slugify(service.name),
        };
        saveStore(store);
        return ws.services[idx];
      }
    }
    const created: Service = {
      ...service,
      id: generateId('srv'),
      slug: service.slug || slugify(service.name),
    };
    ws.services.push(created);
    saveStore(store);
    return created;
  },

  async deleteService(serviceId: string): Promise<void> {
    await delay(80);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    ws.services = ws.services.filter((s) => s.id !== serviceId);
    saveStore(store);
  },

  async saveProvider(
    provider: Omit<Provider, 'id' | 'initials'> & { id?: string }
  ): Promise<Provider> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const parts = provider.name.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

    if (provider.id) {
      const idx = ws.providers.findIndex((p) => p.id === provider.id);
      if (idx !== -1) {
        ws.providers[idx] = { ...ws.providers[idx], ...provider, initials };
        saveStore(store);
        return ws.providers[idx];
      }
    }
    const created: Provider = {
      ...provider,
      id: generateId('prv'),
      initials: initials || 'PR',
    };
    ws.providers.push(created);
    ws.availability.push({ providerId: created.id, weekly: defaultWeek() });
    saveStore(store);
    return created;
  },

  async saveAvailability(avail: ProviderAvailability): Promise<ProviderAvailability> {
    await delay(90);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const idx = ws.availability.findIndex((a) => a.providerId === avail.providerId);
    if (idx !== -1) ws.availability[idx] = avail;
    else ws.availability.push(avail);
    saveStore(store);
    return avail;
  },

  async addTimeOff(entry: Omit<TimeOff, 'id'>): Promise<TimeOff> {
    await delay(90);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const created: TimeOff = { ...entry, id: generateId('to') };
    ws.timeOff.push(created);
    saveStore(store);
    return created;
  },

  async deleteTimeOff(id: string): Promise<void> {
    await delay(80);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    ws.timeOff = ws.timeOff.filter((t) => t.id !== id);
    saveStore(store);
  },

  async saveReminderStep(step: ReminderStep): Promise<ReminderStep> {
    await delay(90);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const idx = ws.reminderSequences.findIndex((s) => s.key === step.key);
    if (idx !== -1) ws.reminderSequences[idx] = step;
    saveStore(store);
    return step;
  },

  async inviteTeamMember(email: string, role: TeamMember['role']): Promise<TeamMember> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    const created: TeamMember = {
      id: generateId('tm'),
      name: email.split('@')[0],
      email,
      role,
      status: 'invited',
      invitedAt: getTodayISO(),
    };
    ws.team.push(created);
    saveStore(store);
    return created;
  },

  async removeTeamMember(id: string): Promise<void> {
    await delay(80);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    ws.team = ws.team.filter((t) => t.id !== id);
    saveStore(store);
  },

  async connectGoogleCalendar(email = 'desk@avondaleclinic.co.zw'): Promise<CalendarConnection> {
    await delay(220);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    ws.calendarConnection = {
      connected: true,
      provider: 'google',
      email,
      calendarName: `${ws.branch.name} — Clinic Schedule`,
      lastSyncedAt: new Date().toISOString(),
    };
    saveStore(store);
    return ws.calendarConnection;
  },

  async disconnectGoogleCalendar(): Promise<CalendarConnection> {
    await delay(100);
    const store = loadStore();
    const ws = getActiveWorkspace(store);
    ws.calendarConnection = { connected: false, provider: 'google' };
    saveStore(store);
    return ws.calendarConnection;
  },

  // --- Public Booking API (resolves across all tenants by branchSlug) ---
  async getPublicBranchServices(branchSlug: string): Promise<{
    branch: Branch;
    services: Service[];
    providers: Provider[];
    dischubConfig: DischubConfig;
  }> {
    await delay(90);
    const store = loadStore();
    if (branchSlug === 'not-found') {
      throw new Error('We could not find this clinic booking page.');
    }
    const { workspace } = findWorkspaceBySlug(store, branchSlug);
    return {
      branch: workspace.branch,
      services: workspace.services.filter((s) => s.active),
      providers: workspace.providers.filter((p) => p.active),
      dischubConfig: workspace.dischubConfig,
    };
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
    await delay(100);
    const store = loadStore();
    const { workspace } = findWorkspaceBySlug(store, params.branchSlug);
    const service = workspace.services.find((s) => s.slug === params.serviceSlug);
    if (!service) {
      throw new Error('Selected service is no longer available.');
    }
    const eligibleProviders = workspace.providers.filter(
      (p) => p.active && service.providerIds.includes(p.id)
    );
    const slots = computeSlotsForDate(workspace, service, params.providerId, params.date);
    return {
      branch: workspace.branch,
      service,
      providers: eligibleProviders,
      slots,
      dischubConfig: workspace.dischubConfig,
    };
  },

  async postPublicBook(req: PublicBookingRequest): Promise<PublicBookingResponse> {
    await delay(360);
    const store = loadStore();
    const { tenantId, workspace } = findWorkspaceBySlug(store, req.branchSlug);
    const service = workspace.services.find((s) => s.id === req.serviceId);
    if (!service) throw new Error('Service not found');

    const slots = computeSlotsForDate(workspace, service, req.providerId, req.date);
    const matchedSlot = slots.find((s) => s.startTime === req.startTime && s.available);
    const resolvedProviderId =
      req.providerId !== 'any'
        ? req.providerId
        : matchedSlot?.providerId ?? service.providerIds[0];
    const provider =
      workspace.providers.find((p) => p.id === resolvedProviderId) ?? workspace.providers[0];

    let patient = workspace.patients.find(
      (p) => p.phone.replace(/\s+/g, '') === req.patientPhone.replace(/\s+/g, '')
    );
    if (!patient) {
      patient = {
        id: generateId('pat'),
        name: req.patientName,
        phone: req.patientPhone,
        email: req.patientEmail || '',
        lastVisitDate: null,
        totalVisits: 0,
        noShowCount: 0,
        notes: [],
      };
      workspace.patients.push(patient);
    }

    const refCode = generateRefCode();
    const confirmToken = `tok_${Math.random().toString(36).slice(2, 11)}`;
    const requiresDeposit =
      workspace.dischubConfig.enabled && service.requireDeposit && service.depositAmountCents > 0;
    const chosenMethod: DischubPaymentMethod = req.paymentMethod ?? 'ecocash';
    const dischubRef = requiresDeposit ? generateDischubRef() : undefined;

    const appointment: Appointment = {
      id: generateId('apt'),
      refCode,
      confirmToken,
      branchId: workspace.branch.id,
      date: req.date,
      startTime: req.startTime,
      endTime: addMinutesToHHMM(req.startTime, service.durationMinutes),
      patientId: patient.id,
      patientName: req.patientName,
      patientPhone: req.patientPhone,
      patientEmail: req.patientEmail || undefined,
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      priceCents: service.priceCents,
      depositAmountCents: requiresDeposit ? service.depositAmountCents : 0,
      depositPaid: requiresDeposit,
      paymentMethod: requiresDeposit ? chosenMethod : undefined,
      providerId: provider.id,
      providerName: provider.name,
      status: 'booked',
      createdAt: new Date().toISOString(),
      history: [
        {
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Booked online',
          detail: requiresDeposit
            ? `Deposit of $${(service.depositAmountCents / 100).toFixed(2)} paid via Dischub (${chosenMethod}) · Ref ${dischubRef}`
            : 'Booked via public booking page',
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
        patientName: req.patientName,
        patientPhone: req.patientPhone,
        serviceName: `${service.name} (Deposit)`,
        amountCents: service.depositAmountCents,
        gatewayFeeCents: fee,
        currency: workspace.dischubConfig.settlementCurrency,
        method: chosenMethod,
        status: 'paid',
        payerAccount: req.payerAccount?.trim() || req.patientPhone,
        createdAt: new Date().toISOString(),
      };
      workspace.transactions.unshift(transaction);
    }

    saveStore(store);

    return {
      appointment,
      refCode,
      confirmToken,
      confirmUrl: `/c/${confirmToken}`,
      requiresDeposit,
      depositAmountCents: requiresDeposit ? service.depositAmountCents : 0,
      dischubCheckoutRef: dischubRef,
      transaction,
    };
  },

  async getBookingByRef(refCode: string): Promise<{ appointment: Appointment; branch: Branch }> {
    await delay(80);
    const store = loadStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.refCode === refCode);
      if (apt) return { appointment: apt, branch: ws.branch };
    }
    throw new Error('Booking reference not found.');
  },

  // --- Patient Confirm API (/c/[token]) across all tenants ---
  async verifyConfirmToken(token: string): Promise<ConfirmTokenPayload> {
    await delay(110);
    const store = loadStore();
    let matchedWs: TenantWorkspace | null = null;
    let apt: Appointment | undefined;

    for (const ws of Object.values(store.workspaces)) {
      const found = ws.appointments.find((a) => a.confirmToken === token);
      if (found) {
        matchedWs = ws;
        apt = found;
        break;
      }
    }

    if (!matchedWs || !apt) {
      throw new Error('This appointment link has expired or could not be found.');
    }

    const service = matchedWs.services.find((s) => s.id === apt!.serviceId) ?? matchedWs.services[0];
    const alternativeSlots: AlternativeSlot[] = [];

    for (let offset = 1; offset <= 5 && alternativeSlots.length < 3; offset++) {
      const candidateDate = addDays(apt.date, offset);
      const daySlots = computeSlotsForDate(
        matchedWs,
        service,
        apt.providerId,
        candidateDate
      ).filter((s) => s.available);
      const pick = daySlots[Math.min(offset * 2, Math.max(0, daySlots.length - 1))];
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

    return {
      appointment: { ...apt },
      branch: matchedWs.branch,
      alternativeSlots,
    };
  },

  async postPublicConfirm(token: string): Promise<Appointment> {
    await delay(140);
    const store = loadStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.confirmToken === token);
      if (apt) {
        apt.status = 'confirmed';
        apt.history.unshift({
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Confirmed attendance',
          detail: 'Tapped "Yes, I\'m coming" on confirmation link',
        });
        saveStore(store);
        return { ...apt };
      }
    }
    throw new Error('Appointment link invalid');
  },

  async postPublicReschedule(
    token: string,
    slot: { date: string; startTime: string }
  ): Promise<Appointment> {
    await delay(150);
    const store = loadStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.confirmToken === token);
      if (apt) {
        const prev = `${apt.date} at ${apt.startTime}`;
        apt.date = slot.date;
        apt.startTime = slot.startTime;
        apt.endTime = addMinutesToHHMM(slot.startTime, apt.durationMinutes);
        apt.status = 'rescheduled';
        apt.history.unshift({
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Rescheduled via link',
          detail: `Changed from ${prev} to ${slot.date} at ${slot.startTime}`,
        });
        saveStore(store);
        return { ...apt };
      }
    }
    throw new Error('Appointment link invalid');
  },

  async postPublicCancel(token: string): Promise<Appointment> {
    await delay(140);
    const store = loadStore();
    for (const ws of Object.values(store.workspaces)) {
      const apt = ws.appointments.find((a) => a.confirmToken === token);
      if (apt) {
        apt.status = 'cancelled';
        apt.history.unshift({
          id: generateId('h'),
          timestamp: new Date().toISOString(),
          actor: 'Patient',
          action: 'Cancelled via link',
          detail: 'Patient cancelled appointment; slot released for backfill',
        });
        saveStore(store);
        return { ...apt };
      }
    }
    throw new Error('Appointment link invalid');
  },

  resetDemoData(): void {
    const seed = buildSeedStore();
    saveStore(seed);
  },
};
