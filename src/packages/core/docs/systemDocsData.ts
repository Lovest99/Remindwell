import type {
  AppointmentStatus,
  Branch,
  DischubConfig,
  Provider,
  ProviderAvailability,
  ReminderStep,
  Service,
} from '../schemas/remindwell';

export interface ClinicDocContext {
  branch: Branch;
  services: Service[];
  providers: Provider[];
  availability: ProviderAvailability[];
  reminders: ReminderStep[];
  dischub: DischubConfig | null;
  origin: string;
}

export interface ArchitectureNode {
  id: string;
  label: string;
  route: string;
  audience: string;
  sla: string;
  summary: string;
  controls: string[];
}

export const ARCHITECTURE_NODES: ArchitectureNode[] = [
  {
    id: 'booking',
    label: 'Patient Booking Engine',
    route: '/book/:branchSlug',
    audience: 'Patients on mobile data (3G)',
    sla: '< 40 KB bundle · 25s flow',
    summary:
      'Lightweight, zero-login booking portal localized per branch slug. Computes real-time open slots against clinician schedules, planned time off, and existing bookings.',
    controls: [
      'Service selection with explicit fee & deposit clarity',
      'Clinician picker or "Any available" smart assignment',
      'Optional Dischub local deposit capture at checkout',
    ],
  },
  {
    id: 'confirm',
    label: 'One-Tap Confirmation Links',
    route: '/c/:token',
    audience: 'Patients via WhatsApp / SMS',
    sla: '99.99% uptime · Zero password',
    summary:
      'Tokenized patient action page sent in automated 24h and 2h reminders. Offers direct attendance confirmation or three pre-computed alternative time slots.',
    controls: [
      'One tap saves "Confirmed" status straight to desk timeline',
      'Self-reschedule picks next open slot without calling reception',
      'Cancellation immediately frees slot into reception backfill queue',
    ],
  },
  {
    id: 'workspace',
    label: 'Clinic Desk Workspace',
    route: '/app/*',
    audience: 'Receptionists, clinicians, clinic owners',
    sla: 'Role-aware · ⌘K natural commands',
    summary:
      'Five focused screens: Today timeline, Appointments log, Patients CRM, Performance Reports, and Settings. Assistant rail proposes tomorrow reminders and waitlist backfills.',
    controls: [
      'Vertical day timeline with one-tap status updates & backfill',
      'Command palette (⌘K) supports natural language rescheduling',
      'Strict tenant session handshake headers per clinic organization',
    ],
  },
  {
    id: 'dischub',
    label: 'Dischub Local Settlement',
    route: '/api/workspace/dischub/*',
    audience: 'Zimbabwe wallets & card rails',
    sla: 'Instant ledger tie · USD & ZiG',
    summary:
      'Collects refundable booking deposits over EcoCash, InnBucks, OneMoney, O’mari, ZimSwitch, Visa, and Mastercard with isolated branch settlement.',
    controls: [
      'Automatic mapping from Dischub reference to appointment Ref code',
      'One-click refund back to payer account on timely cancellations',
      'Per-branch enablement toggle for each local payment method',
    ],
  },
];

export interface SopWindow {
  key: 'opening' | 'daytime' | 'triage' | 'cashup';
  time: string;
  title: string;
  owner: string;
  objective: string;
  steps: string[];
}

export const FRONT_DESK_SOP: SopWindow[] = [
  {
    key: 'opening',
    time: '07:50',
    title: 'Morning Desk Opening',
    owner: 'Head Receptionist',
    objective: 'Lock today’s clinician chairs and handle overnight cancellations before doors open.',
    steps: [
      'Open Today (/app) and review the Confirmed vs Booked count in the status strip.',
      'Check the Unscheduled / Backfill queue for any overnight WhatsApp cancellations.',
      'Tap Approve on prepared Assistant waitlist proposals to offer open chairs to reliable patients.',
      'Verify Google Calendar sync status under Settings → Team & Calendar.',
    ],
  },
  {
    key: 'daytime',
    time: '08:00 – 16:30',
    title: 'Active Clinic Flow & Walk-ins',
    owner: 'Reception Desk',
    objective: 'Keep arrival status current so wait times stay predictable across consultation rooms.',
    steps: [
      'Mark patients as Attended on check-in (updates patient visit count and last visit date).',
      'Use + New booking on Today or press ⌘K to book walk-ins directly into open slots.',
      'If a patient runs more than 15 minutes late without notice, tap Reschedule to move without losing history.',
      'Record private clinical or reception prep notes inside the Patient drawer.',
    ],
  },
  {
    key: 'triage',
    time: '16:40',
    title: 'Tomorrow Confirmation Triage',
    owner: 'Reception Desk',
    objective: 'Ensure ≥ 90% of tomorrow’s schedule is confirmed before staff close.',
    steps: [
      'Toggle Today → Tomorrow on /app to inspect the next day’s schedule.',
      'Review the Assistant rail batch of unconfirmed visits and approve the reminder dispatch.',
      'For high-value procedures requiring a deposit, verify Dischub status reads Paid.',
      'Call only the small subset of patients who did not respond to WhatsApp or SMS.',
    ],
  },
  {
    key: 'cashup',
    time: '17:00',
    title: 'End-of-Day Reconciliation',
    owner: 'Practice Manager / Reception',
    objective: 'Balance collected deposits and verify no-show records for daily audit.',
    steps: [
      'Mark any unattended slots as No-show so reliability risk metrics stay accurate.',
      'Open Settings → Local deposits to verify every paid EcoCash/InnBucks/Card entry matches its appointment reference.',
      'Process same-day deposit refunds for timely reschedules or cancelled visits.',
      'Export CSV from Appointments or print PDF performance summary from Reports if required for accounting.',
    ],
  },
];

export const STATUS_LIFECYCLE: Record<
  AppointmentStatus,
  {
    label: string;
    meaning: string;
    patientNotice: string;
    nextActions: AppointmentStatus[];
    backfillTriggered: boolean;
  }
> = {
  booked: {
    label: 'Booked',
    meaning: 'Slot reserved online or by reception; awaiting patient confirmation.',
    patientNotice: '24h and 2h WhatsApp / SMS confirmation links scheduled.',
    nextActions: ['confirmed', 'rescheduled', 'cancelled'],
    backfillTriggered: false,
  },
  confirmed: {
    label: 'Confirmed',
    meaning: 'Patient tapped "Yes, I’m coming" or paid a booking deposit.',
    patientNotice: '2h arrival reminder queued with branch address.',
    nextActions: ['attended', 'rescheduled', 'no_show', 'cancelled'],
    backfillTriggered: false,
  },
  rescheduled: {
    label: 'Rescheduled',
    meaning: 'Moved cleanly to another date/time via desk or /c/:token link.',
    patientNotice: 'Updated time confirmation issued; original slot freed.',
    nextActions: ['confirmed', 'attended', 'cancelled'],
    backfillTriggered: true,
  },
  attended: {
    label: 'Attended',
    meaning: 'Patient arrived and completed visit. Total visits incremented.',
    patientNotice: 'Optional 24h post-visit follow-up message queued.',
    nextActions: [],
    backfillTriggered: false,
  },
  no_show: {
    label: 'No-show',
    meaning: 'Patient did not attend; patient no-show count incremented.',
    patientNotice: 'Reception flagged for deposit requirement on future bookings.',
    nextActions: ['rescheduled'],
    backfillTriggered: true,
  },
  cancelled: {
    label: 'Cancelled',
    meaning: 'Visit released in advance; eligible for Dischub deposit refund if on time.',
    patientNotice: 'Cancellation confirmation logged in appointment history.',
    nextActions: ['rescheduled'],
    backfillTriggered: true,
  },
};

export interface ApiEndpointDoc {
  id: string;
  method: 'GET' | 'POST' | 'PATCH' | 'PUT';
  pathTemplate: string;
  scope: 'Public Portal' | 'Clinic Workspace' | 'Health & Handshake';
  description: string;
  sampleBody?: Record<string, unknown>;
  notes: string;
}

export const API_ENDPOINTS: ApiEndpointDoc[] = [
  {
    id: 'public-branch',
    method: 'GET',
    pathTemplate: '/api/public/branches/{branchSlug}',
    scope: 'Public Portal',
    description: 'Fetch active services, clinicians, and Dischub deposit config for a branch booking URL.',
    notes: 'Strictly tenant-isolated by branchSlug. Unrecognized slugs return HTTP 404.',
  },
  {
    id: 'public-slots',
    method: 'GET',
    pathTemplate: '/api/public/branches/{branchSlug}/slots?serviceSlug={serviceSlug}&providerId=any&date={today}',
    scope: 'Public Portal',
    description: 'Compute open 30/45/60-min time slots excluding booked visits and provider time off.',
    notes: 'Re-evaluated on every request so double-bookings cannot slip through.',
  },
  {
    id: 'workspace-today',
    method: 'GET',
    pathTemplate: '/api/workspace/today?date={today}',
    scope: 'Clinic Workspace',
    description: 'Return today’s chronological schedule plus unscheduled backfill candidates.',
    notes: 'Scoped automatically via signed X-Remindwell-Tenant + Bearer session token.',
  },
  {
    id: 'health',
    method: 'GET',
    pathTemplate: '/api/health',
    scope: 'Health & Handshake',
    description: 'Live subsystem probe for booking, confirmation links, WhatsApp dispatcher, and Dischub.',
    notes: 'Powers the public /status page and workspace connection indicator.',
  },
  {
    id: 'demo-slots',
    method: 'GET',
    pathTemplate: '/api/public/demo-slots?date={today}',
    scope: 'Public Portal',
    description: 'List open 15-minute walkthrough times (Africa/Harare CAT) for the demo scheduler.',
    notes: 'Prevents overlapping demo reservations across prospective clinics.',
  },
];

export const MARKETING_METRICS = [
  { label: 'Average no-show reduction', value: '-64%', context: 'Within 60 days across 4 Zimbabwe clinics' },
  { label: 'Advance confirmation rate', value: '93.4%', context: 'Median patient response in 18 minutes' },
  { label: 'Annual revenue recovered', value: '$18,400', context: 'Average per active clinic branch' },
  { label: 'Median online booking time', value: '25 sec', context: 'Tested on 3G mobile data, zero logins' },
];

export const PRICING_MATRIX = [
  {
    plan: 'Starter',
    monthly: '$59/mo',
    annual: '$49/mo (billed annually)',
    audience: 'Solo practices & 1–3 room clinics',
    branches: '1 branch',
    clinicians: 'Up to 3 clinicians',
    rails: 'EcoCash & InnBucks deposits',
    support: 'Next business day email & WhatsApp',
  },
  {
    plan: 'Growth',
    monthly: '$145/mo',
    annual: '$119/mo (billed annually)',
    audience: 'Busy multi-clinician practices',
    branches: 'Up to 3 branches',
    clinicians: 'Up to 12 clinicians',
    rails: 'All 7 Dischub local & card rails',
    support: 'Same-day WhatsApp onboarding & support',
  },
  {
    plan: 'Enterprise',
    monthly: 'Custom',
    annual: 'Custom multi-branch agreement',
    audience: 'Hospital groups & regional networks',
    branches: 'Unlimited branches',
    clinicians: 'Unlimited clinicians & rooms',
    rails: 'Branch-level payouts & custom rules',
    support: 'Named onboarding lead & SLA',
  },
];
