import {
  type AlternativeSlot,
  type Appointment,
  type AppointmentStatus,
  type Branch,
  type CalendarConnection,
  type ConfirmTokenPayload,
  type DayKey,
  type Patient,
  type Provider,
  type ProviderAvailability,
  type PublicBookingRequest,
  type PublicBookingResponse,
  type ReminderStep,
  type ReportsData,
  type Service,
  type TeamMember,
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

const STORAGE_KEY = 'remindwell_store_v1';

interface RemindwellStore {
  branch: Branch;
  services: Service[];
  providers: Provider[];
  availability: ProviderAvailability[];
  timeOff: TimeOff[];
  reminderSequences: ReminderStep[];
  team: TeamMember[];
  calendarConnection: CalendarConnection;
  patients: Patient[];
  appointments: Appointment[];
}

function buildSeedStore(): RemindwellStore {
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

  const defaultWeek = (): Record<DayKey, Array<{ start: string; end: string }>> => ({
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
  });

  const availability: ProviderAvailability[] = providers.map((p) => ({
    providerId: p.id,
    weekly: defaultWeek(),
  }));

  const timeOff: TimeOff[] = [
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
  ];

  const reminderSequences: ReminderStep[] = [
    {
      key: '24h',
      label: '24 hours before',
      description: 'Primary confirmation request so patients can confirm or reschedule early.',
      enabled: true,
      channelOrder: ['whatsapp', 'sms', 'email'],
      templates: {
        whatsapp:
          'Hi {patient_name}, reminder for your {service} with {provider} tomorrow ({date}) at {time}. Tap to confirm or reschedule: {confirm_url}',
        sms: 'Avondale Clinic: {service} tomorrow at {time}. Confirm or reschedule here: {confirm_url}',
        email:
          'Hello {patient_name},\n\nThis is a reminder for your {service} with {provider} on {date} at {time}.\n\nPlease confirm your attendance: {confirm_url}',
      },
    },
    {
      key: '2h',
      label: '2 hours before',
      description: 'Short heads-up with clinic directions for confirmed bookings.',
      enabled: true,
      channelOrder: ['whatsapp', 'sms', 'email'],
      templates: {
        whatsapp:
          'See you in 2 hours, {patient_name}! Your {service} starts at {time} at 42 King George Rd, Avondale.',
        sms: 'See you at {time} for your {service} at Avondale Medical & Dental (42 King George Rd).',
        email:
          'Hi {patient_name},\n\nWe look forward to seeing you at {time} today for your {service}.',
      },
    },
    {
      key: 'followup',
      label: 'Post-visit follow-up',
      description: 'Sent 24 hours after an attended visit with care notes and rebooking link.',
      enabled: false,
      channelOrder: ['email', 'whatsapp', 'sms'],
      templates: {
        whatsapp:
          'Thank you for visiting Avondale Medical & Dental, {patient_name}. Need a follow-up visit? Book anytime at {booking_url}',
        sms: 'Thanks for visiting Avondale Clinic! Rebook anytime at {booking_url}',
        email:
          'Dear {patient_name},\n\nThank you for visiting us. If you need a follow-up appointment, you can book online here: {booking_url}',
      },
    },
  ];

  const team: TeamMember[] = [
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
    {
      id: 'tm_4',
      name: 'Kudzai Mutasa',
      email: 'kudzai.frontdesk@avondaleclinic.co.zw',
      role: 'reception',
      status: 'invited',
      invitedAt: yesterday,
    },
  ];

  const calendarConnection: CalendarConnection = {
    connected: false,
    provider: 'google',
  };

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
          content: 'Missed two afternoon appointments — require deposit for dental bookings.',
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
          detail: 'Paid $20 deposit via Paynow',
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
          detail: 'Scheduled by reception desk',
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
      history: [
        {
          id: 'h_107_1',
          timestamp: `${yesterday}T09:00:00Z`,
          actor: 'Patient',
          action: 'Booked online',
          detail: 'Booked via public link',
        },
      ],
    },
    // Tomorrow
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
      history: [
        {
          id: 'h_201_1',
          timestamp: `${yesterday}T15:00:00Z`,
          actor: 'Patient',
          action: 'Booked online',
          detail: 'Awaiting 24h reminder confirmation',
        },
      ],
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
      providerId: 'prv_rumbidzai',
      providerName: 'Dr. Rumbidzai Chikwanda',
      status: 'confirmed',
      createdAt: `${yesterday}T16:10:00Z`,
      history: [
        {
          id: 'h_202_1',
          timestamp: `${today}T08:00:00Z`,
          actor: 'Patient',
          action: 'Confirmed',
          detail: 'Confirmed via WhatsApp link',
        },
      ],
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
      history: [
        {
          id: 'h_203_1',
          timestamp: `${today}T07:30:00Z`,
          actor: 'Patient',
          action: 'Cancelled',
          detail: 'Work travel conflict',
        },
      ],
    },
    // Future days (for /app/appointments 14-day default view)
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
      history: [
        {
          id: 'h_301_1',
          timestamp: `${yesterday}T11:30:00Z`,
          actor: 'Patient',
          action: 'Booked online',
          detail: 'Booked via Avondale public booking page',
        },
      ],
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
      history: [
        {
          id: 'h_302_1',
          timestamp: `${today}T06:20:00Z`,
          actor: 'Tariro Dube',
          action: 'Created booking',
          detail: 'Booked by phone',
        },
      ],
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
      providerId: 'prv_rumbidzai',
      providerName: 'Dr. Rumbidzai Chikwanda',
      status: 'confirmed',
      createdAt: `${today}T07:10:00Z`,
      history: [],
    },
  ];

  return {
    branch,
    services,
    providers,
    availability,
    timeOff,
    reminderSequences,
    team,
    calendarConnection,
    patients,
    appointments,
  };
}

function loadStore(): RemindwellStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as RemindwellStore;
    }
  } catch {
    // ignore storage errors
  }
  const seed = buildSeedStore();
  saveStore(seed);
  return seed;
}

function saveStore(store: RemindwellStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

const delay = (ms = 110) => new Promise((resolve) => setTimeout(resolve, ms));

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function generateRefCode(): string {
  return `RW-${Math.floor(1000 + Math.random() * 9000)}`;
}

function computeSlotsForDate(
  store: RemindwellStore,
  service: Service,
  providerId: string,
  dateISO: string
): TimeSlot[] {
  const dayKey = getDayKeyFromISO(dateISO);
  const candidateProviderIds =
    providerId === 'any'
      ? service.providerIds.filter((pid) =>
          store.providers.some((p) => p.id === pid && p.active)
        )
      : [providerId];

  const slotsMap = new Map<string, TimeSlot>();

  for (const pid of candidateProviderIds) {
    const provider = store.providers.find((p) => p.id === pid);
    if (!provider || !provider.active) continue;

    // Check time off
    const isOff = store.timeOff.some(
      (to) => to.providerId === pid && dateISO >= to.startDate && dateISO <= to.endDate
    );
    if (isOff) continue;

    const avail = store.availability.find((a) => a.providerId === pid);
    const ranges = avail?.weekly[dayKey] ?? [];

    const takenAppointments = store.appointments.filter(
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
  // For testing rollback behavior if desired
  simulateNextFailure: false,

  async getBranch(slug?: string): Promise<Branch> {
    await delay(80);
    const store = loadStore();
    if (slug && slug !== store.branch.slug && slug !== 'demo') {
      // Allow graceful resolution to active branch if user changed slug
      return store.branch;
    }
    return store.branch;
  },

  async updateBranch(updates: Partial<Branch>): Promise<Branch> {
    await delay(120);
    const store = loadStore();
    store.branch = { ...store.branch, ...updates };
    saveStore(store);
    return store.branch;
  },

  async getTodayDashboard(dateISO: string): Promise<{
    branch: Branch;
    appointments: Appointment[];
    unscheduled: Appointment[];
    providers: Provider[];
    services: Service[];
    patients: Patient[];
  }> {
    await delay(110);
    const store = loadStore();
    const dayAppointments = store.appointments
      .filter((a) => a.date === dateISO)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const unscheduled = dayAppointments.filter(
      (a) => a.status === 'cancelled' || a.status === 'no_show'
    );

    return {
      branch: store.branch,
      appointments: dayAppointments,
      unscheduled,
      providers: store.providers,
      services: store.services,
      patients: store.patients,
    };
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
    branch: Branch;
  }> {
    await delay(120);
    const store = loadStore();
    let list = [...store.appointments];

    if (params?.startDate) {
      list = list.filter((a) => a.date >= params.startDate!);
    }
    if (params?.endDate) {
      list = list.filter((a) => a.date <= params.endDate!);
    }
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
      providers: store.providers,
      services: store.services,
      branch: store.branch,
    };
  },

  async updateAppointmentStatus(
    appointmentId: string,
    status: AppointmentStatus,
    actor = 'Reception'
  ): Promise<Appointment> {
    await delay(140);
    if (this.simulateNextFailure) {
      this.simulateNextFailure = false;
      throw new Error('Network timeout — status change was rolled back.');
    }
    const store = loadStore();
    const apt = store.appointments.find((a) => a.id === appointmentId);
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

    // Sync patient counters
    const patient = store.patients.find((p) => p.id === apt.patientId);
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
    await delay(140);
    const store = loadStore();
    const apt = store.appointments.find((a) => a.id === appointmentId);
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
    await delay(120);
    const store = loadStore();
    const apt = store.appointments.find((a) => a.id === appointmentId);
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
    await delay(150);
    const store = loadStore();
    const source = store.appointments.find((a) => a.id === params.sourceAppointmentId);
    const patient = store.patients.find((p) => p.id === params.patientId);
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

    // Remove the old cancelled/no_show slot from unscheduled queue by marking replaced or keeping history cleanly
    store.appointments = store.appointments.filter((a) => a.id !== source.id);
    store.appointments.push(newApt);
    saveStore(store);
    return newApt;
  },

  async getPatients(): Promise<{ patients: Patient[]; appointments: Appointment[] }> {
    await delay(100);
    const store = loadStore();
    return {
      patients: [...store.patients].sort((a, b) => a.name.localeCompare(b.name)),
      appointments: store.appointments,
    };
  },

  async addPatientNote(patientId: string, content: string, author = 'Reception'): Promise<Patient> {
    await delay(110);
    const store = loadStore();
    const patient = store.patients.find((p) => p.id === patientId);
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

  async getReports(startDate: string, endDate: string): Promise<ReportsData> {
    await delay(140);
    const store = loadStore();

    // Scale realistic clinic series cleanly based on date window length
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
      return {
        week: label,
        ...item,
      };
    });

    const totalBookings =
      weekly.reduce((acc, w) => acc + w.bookings, 0) + store.appointments.length;
    const avgConfirmation = Math.round(
      weekly.reduce((acc, w) => acc + w.confirmationRate, 0) / weekly.length
    );
    const avgNoShow = Number(
      (weekly.reduce((acc, w) => acc + w.noShowRate, 0) / weekly.length).toFixed(1)
    );
    const totalRevenueRecoveredCents =
      weekly.reduce((acc, w) => acc + w.revenueRecovered, 0) * 100;

    const topNoShowPatients = store.patients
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

    const providerStats = store.providers.map((prv, idx) => {
      const base = [
        { total: 118, confirmed: 110, attended: 105, noShows: 4 },
        { total: 92, confirmed: 87, attended: 84, noShows: 3 },
        { total: 78, confirmed: 68, attended: 65, noShows: 6 },
        { total: 84, confirmed: 79, attended: 76, noShows: 3 },
      ][idx % 4];
      const liveCount = store.appointments.filter((a) => a.providerId === prv.id).length;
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

  // Settings
  async getSettings(): Promise<{
    branch: Branch;
    services: Service[];
    providers: Provider[];
    availability: ProviderAvailability[];
    timeOff: TimeOff[];
    reminderSequences: ReminderStep[];
    team: TeamMember[];
    calendarConnection: CalendarConnection;
  }> {
    await delay(100);
    const store = loadStore();
    return {
      branch: store.branch,
      services: store.services,
      providers: store.providers,
      availability: store.availability,
      timeOff: store.timeOff,
      reminderSequences: store.reminderSequences,
      team: store.team,
      calendarConnection: store.calendarConnection,
    };
  },

  async saveService(service: Omit<Service, 'id' | 'slug'> & { id?: string; slug?: string }): Promise<Service> {
    await delay(110);
    const store = loadStore();
    if (service.id) {
      const idx = store.services.findIndex((s) => s.id === service.id);
      if (idx !== -1) {
        store.services[idx] = {
          ...store.services[idx],
          ...service,
          slug: service.slug || slugify(service.name),
        };
        saveStore(store);
        return store.services[idx];
      }
    }
    const created: Service = {
      ...service,
      id: generateId('srv'),
      slug: service.slug || slugify(service.name),
    };
    store.services.push(created);
    saveStore(store);
    return created;
  },

  async deleteService(serviceId: string): Promise<void> {
    await delay(90);
    const store = loadStore();
    store.services = store.services.filter((s) => s.id !== serviceId);
    saveStore(store);
  },

  async saveProvider(provider: Omit<Provider, 'id' | 'initials'> & { id?: string }): Promise<Provider> {
    await delay(110);
    const store = loadStore();
    const parts = provider.name.replace(/^Dr\.\s*/i, '').trim().split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

    if (provider.id) {
      const idx = store.providers.findIndex((p) => p.id === provider.id);
      if (idx !== -1) {
        store.providers[idx] = { ...store.providers[idx], ...provider, initials };
        saveStore(store);
        return store.providers[idx];
      }
    }
    const created: Provider = {
      ...provider,
      id: generateId('prv'),
      initials: initials || 'PR',
    };
    store.providers.push(created);
    store.availability.push({
      providerId: created.id,
      weekly: {
        mon: [{ start: '08:00', end: '17:00' }],
        tue: [{ start: '08:00', end: '17:00' }],
        wed: [{ start: '08:00', end: '17:00' }],
        thu: [{ start: '08:00', end: '17:00' }],
        fri: [{ start: '08:00', end: '16:30' }],
        sat: [],
        sun: [],
      },
    });
    saveStore(store);
    return created;
  },

  async saveAvailability(avail: ProviderAvailability): Promise<ProviderAvailability> {
    await delay(100);
    const store = loadStore();
    const idx = store.availability.findIndex((a) => a.providerId === avail.providerId);
    if (idx !== -1) {
      store.availability[idx] = avail;
    } else {
      store.availability.push(avail);
    }
    saveStore(store);
    return avail;
  },

  async addTimeOff(entry: Omit<TimeOff, 'id'>): Promise<TimeOff> {
    await delay(100);
    const store = loadStore();
    const created: TimeOff = { ...entry, id: generateId('to') };
    store.timeOff.push(created);
    saveStore(store);
    return created;
  },

  async deleteTimeOff(id: string): Promise<void> {
    await delay(80);
    const store = loadStore();
    store.timeOff = store.timeOff.filter((t) => t.id !== id);
    saveStore(store);
  },

  async saveReminderStep(step: ReminderStep): Promise<ReminderStep> {
    await delay(100);
    const store = loadStore();
    const idx = store.reminderSequences.findIndex((s) => s.key === step.key);
    if (idx !== -1) {
      store.reminderSequences[idx] = step;
    }
    saveStore(store);
    return step;
  },

  async inviteTeamMember(email: string, role: TeamMember['role']): Promise<TeamMember> {
    await delay(120);
    const store = loadStore();
    const created: TeamMember = {
      id: generateId('tm'),
      name: email.split('@')[0],
      email,
      role,
      status: 'invited',
      invitedAt: getTodayISO(),
    };
    store.team.push(created);
    saveStore(store);
    return created;
  },

  async removeTeamMember(id: string): Promise<void> {
    await delay(90);
    const store = loadStore();
    store.team = store.team.filter((t) => t.id !== id);
    saveStore(store);
  },

  async connectGoogleCalendar(email = 'desk@avondaleclinic.co.zw'): Promise<CalendarConnection> {
    await delay(260);
    const store = loadStore();
    store.calendarConnection = {
      connected: true,
      provider: 'google',
      email,
      calendarName: `${store.branch.name} — Clinic Schedule`,
      lastSyncedAt: new Date().toISOString(),
    };
    saveStore(store);
    return store.calendarConnection;
  },

  async disconnectGoogleCalendar(): Promise<CalendarConnection> {
    await delay(120);
    const store = loadStore();
    store.calendarConnection = {
      connected: false,
      provider: 'google',
    };
    saveStore(store);
    return store.calendarConnection;
  },

  // Public Booking API
  async getPublicBranchServices(branchSlug: string): Promise<{
    branch: Branch;
    services: Service[];
    providers: Provider[];
  }> {
    await delay(100);
    const store = loadStore();
    if (branchSlug === 'not-found') {
      throw new Error('We could not find this clinic booking page.');
    }
    return {
      branch: store.branch,
      services: store.services.filter((s) => s.active),
      providers: store.providers.filter((p) => p.active),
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
  }> {
    await delay(120);
    const store = loadStore();
    const service = store.services.find((s) => s.slug === params.serviceSlug);
    if (!service) {
      throw new Error('Selected service is no longer available.');
    }
    const eligibleProviders = store.providers.filter(
      (p) => p.active && service.providerIds.includes(p.id)
    );
    const slots = computeSlotsForDate(store, service, params.providerId, params.date);
    return {
      branch: store.branch,
      service,
      providers: eligibleProviders,
      slots,
    };
  },

  async postPublicBook(req: PublicBookingRequest): Promise<PublicBookingResponse> {
    await delay(420);
    const store = loadStore();
    const service = store.services.find((s) => s.id === req.serviceId);
    if (!service) throw new Error('Service not found');

    const slots = computeSlotsForDate(store, service, req.providerId, req.date);
    const matchedSlot = slots.find((s) => s.startTime === req.startTime && s.available);
    const resolvedProviderId =
      req.providerId !== 'any'
        ? req.providerId
        : matchedSlot?.providerId ?? service.providerIds[0];
    const provider = store.providers.find((p) => p.id === resolvedProviderId) ?? store.providers[0];

    // Match or create patient
    let patient = store.patients.find(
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
      store.patients.push(patient);
    }

    const refCode = generateRefCode();
    const confirmToken = `tok_${Math.random().toString(36).slice(2, 11)}`;
    const appointment: Appointment = {
      id: generateId('apt'),
      refCode,
      confirmToken,
      branchId: store.branch.id,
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
      depositAmountCents: service.requireDeposit ? service.depositAmountCents : 0,
      depositPaid: service.requireDeposit,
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
          detail: service.requireDeposit
            ? `Deposit of $${(service.depositAmountCents / 100).toFixed(2)} authorized via Paynow`
            : 'Booked via public booking page',
        },
      ],
    };

    store.appointments.push(appointment);
    saveStore(store);

    return {
      appointment,
      refCode,
      confirmToken,
      confirmUrl: `/c/${confirmToken}`,
      requiresDeposit: service.requireDeposit && service.depositAmountCents > 0,
      depositAmountCents: service.requireDeposit ? service.depositAmountCents : 0,
      paynowRedirectUrl:
        service.requireDeposit && service.depositAmountCents > 0
          ? `https://www.paynow.co.zw/Payment/ConfirmPayment/${refCode}`
          : undefined,
    };
  },

  async getBookingByRef(refCode: string): Promise<{ appointment: Appointment; branch: Branch }> {
    await delay(90);
    const store = loadStore();
    const apt = store.appointments.find((a) => a.refCode === refCode);
    if (!apt) throw new Error('Booking reference not found.');
    return { appointment: apt, branch: store.branch };
  },

  // Patient Confirm API (/c/[token])
  async verifyConfirmToken(token: string): Promise<ConfirmTokenPayload> {
    await delay(140);
    const store = loadStore();
    const apt = store.appointments.find((a) => a.confirmToken === token);
    if (!apt) {
      throw new Error('This appointment link has expired or could not be found.');
    }

    const service = store.services.find((s) => s.id === apt.serviceId) ?? store.services[0];
    const alternativeSlots: AlternativeSlot[] = [];

    for (let offset = 1; offset <= 5 && alternativeSlots.length < 3; offset++) {
      const candidateDate = addDays(apt.date, offset);
      const daySlots = computeSlotsForDate(store, service, apt.providerId, candidateDate).filter(
        (s) => s.available
      );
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
      branch: store.branch,
      alternativeSlots,
    };
  },

  async postPublicConfirm(token: string): Promise<Appointment> {
    await delay(160);
    const store = loadStore();
    const apt = store.appointments.find((a) => a.confirmToken === token);
    if (!apt) throw new Error('Appointment link invalid');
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
  },

  async postPublicReschedule(
    token: string,
    slot: { date: string; startTime: string }
  ): Promise<Appointment> {
    await delay(180);
    const store = loadStore();
    const apt = store.appointments.find((a) => a.confirmToken === token);
    if (!apt) throw new Error('Appointment link invalid');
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
  },

  async postPublicCancel(token: string): Promise<Appointment> {
    await delay(160);
    const store = loadStore();
    const apt = store.appointments.find((a) => a.confirmToken === token);
    if (!apt) throw new Error('Appointment link invalid');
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
  },

  resetDemoData(): void {
    const seed = buildSeedStore();
    saveStore(seed);
  },
};
