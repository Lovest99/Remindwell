import type {
  Appointment,
  DayKey,
  Patient,
  Provider,
  ProviderAvailability,
  Service,
  TimeRange,
} from '../schemas/remindwell';
import { addDays, formatCurrency, formatLongDate, getTodayISO } from '../utils/format';

export type WorkspaceRole = 'reception' | 'clinician' | 'owner';

export type ProposalKind = 'reminder' | 'backfill' | 'deposit' | 'patient_followup';

export type ProposalStatus = 'proposed' | 'approved' | 'dismissed';

export interface AssistantProposal {
  id: string;
  kind: ProposalKind;
  headline: string;
  detail: string;
  reason: string;
  primaryLabel: string;
  editableMessage?: string;
  status: ProposalStatus;
  appointmentIds?: string[];
  sourceAppointmentId?: string;
  suggestedPatientId?: string;
  suggestedPatientName?: string;
  waitlistCount?: number;
}

export interface NaturalLanguageAction {
  id: string;
  label: string;
  detail: string;
  kind:
    | 'reschedule'
    | 'filter_unconfirmed'
    | 'show_noshows'
    | 'backfill_slot'
    | 'send_reminders'
    | 'navigate'
    | 'switch_role';
  payload?: {
    appointmentId?: string;
    date?: string;
    startTime?: string;
    route?: string;
    role?: WorkspaceRole;
    sourceAppointmentId?: string;
    patientId?: string;
  };
}

export function buildAssistantProposals(params: {
  todayAppointments: Appointment[];
  tomorrowAppointments: Appointment[];
  patients: Patient[];
  branchName: string;
  approvedIds: Set<string>;
  dismissedIds: Set<string>;
}): AssistantProposal[] {
  const {
    todayAppointments,
    tomorrowAppointments,
    patients,
    branchName,
    approvedIds,
    dismissedIds,
  } = params;

  const proposals: AssistantProposal[] = [];

  // 1. Tomorrow unconfirmed batch
  const unconfirmedTomorrow = tomorrowAppointments.filter(
    (a) => a.status === 'booked'
  );
  if (unconfirmedTomorrow.length > 0) {
    const id = `prop_rem_tomorrow_${unconfirmedTomorrow.length}`;
    const names = unconfirmedTomorrow
      .slice(0, 3)
      .map((a) => a.patientName)
      .join(', ');
    proposals.push({
      id,
      kind: 'reminder',
      headline: `${unconfirmedTomorrow.length} ${
        unconfirmedTomorrow.length === 1 ? 'patient is' : 'patients are'
      } unconfirmed for tomorrow. Send reminders?`,
      detail: names + (unconfirmedTomorrow.length > 3 ? ` +${unconfirmedTomorrow.length - 3} more` : ''),
      reason: 'Unconfirmed visits cancel late 4x more often than confirmed visits.',
      primaryLabel: 'Send reminders',
      editableMessage: `Hi {{name}}, please confirm your visit at ${branchName} tomorrow at {{time}}. Reply YES or tap your link to move it.`,
      status: approvedIds.has(id)
        ? 'approved'
        : dismissedIds.has(id)
        ? 'dismissed'
        : 'proposed',
      appointmentIds: unconfirmedTomorrow.map((a) => a.id),
    });
  }

  // 2. Cancelled or no-show slot ready to backfill with waitlist match
  const openSlots = [...todayAppointments, ...tomorrowAppointments].filter(
    (a) => a.status === 'cancelled' || a.status === 'no_show'
  );
  const bookedPatientIds = new Set(
    [...todayAppointments, ...tomorrowAppointments]
      .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
      .map((a) => a.patientId)
  );
  const waitlistCandidates = patients
    .filter((p) => !bookedPatientIds.has(p.id))
    .sort((a, b) => a.noShowCount - b.noShowCount || b.totalVisits - a.totalVisits);

  if (openSlots.length > 0 && waitlistCandidates.length > 0) {
    const slot = openSlots[0];
    const bestMatch = waitlistCandidates[0];
    const id = `prop_backfill_${slot.id}`;
    const dayLabel =
      slot.date === getTodayISO() ? 'Today' : formatLongDate(slot.date);
    proposals.push({
      id,
      kind: 'backfill',
      headline: `${dayLabel} ${slot.startTime} opened — ${Math.min(
        waitlistCandidates.length,
        3
      )} waitlist matches. Fill with ${bestMatch.name}?`,
      detail: `${slot.serviceName} with ${slot.providerName}`,
      reason: `${bestMatch.name} has ${bestMatch.totalVisits} attended visits and ${bestMatch.noShowCount} no-shows.`,
      primaryLabel: `Fill with ${bestMatch.name.split(' ')[0]}`,
      editableMessage: `Hi ${bestMatch.name}, an earlier ${slot.serviceName} slot opened ${dayLabel.toLowerCase()} at ${slot.startTime} with ${slot.providerName}. Reply YES to take it.`,
      status: approvedIds.has(id)
        ? 'approved'
        : dismissedIds.has(id)
        ? 'dismissed'
        : 'proposed',
      sourceAppointmentId: slot.id,
      suggestedPatientId: bestMatch.id,
      suggestedPatientName: bestMatch.name,
      waitlistCount: Math.min(waitlistCandidates.length, 3),
    });
  }

  // 3. Overdue / unpaid deposits
  const unpaidDeposits = [...todayAppointments, ...tomorrowAppointments].filter(
    (a) =>
      a.depositAmountCents &&
      a.depositAmountCents > 0 &&
      !a.depositPaid &&
      a.status !== 'cancelled' &&
      a.status !== 'no_show'
  );
  if (unpaidDeposits.length > 0) {
    const first = unpaidDeposits[0];
    const id = `prop_deposit_${first.id}`;
    proposals.push({
      id,
      kind: 'deposit',
      headline: `Deposit unpaid for ${first.patientName} (${formatCurrency(
        first.depositAmountCents ?? 0
      )}). Send EcoCash prompt?`,
      detail: `${first.serviceName} · ${first.startTime}`,
      reason: 'Visits with a paid deposit have a 97% attendance rate.',
      primaryLabel: 'Send deposit link',
      editableMessage: `Hi ${first.patientName}, your ${formatCurrency(
        first.depositAmountCents ?? 0
      )} deposit secures your ${first.startTime} visit at ${branchName}. Pay via EcoCash, InnBucks, or card.`,
      status: approvedIds.has(id)
        ? 'approved'
        : dismissedIds.has(id)
        ? 'dismissed'
        : 'proposed',
      appointmentIds: [first.id],
    });
  }

  return proposals;
}

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

function nextWeekdayISO(targetDay: number): string {
  const today = new Date();
  const current = today.getDay();
  let diff = (targetDay - current + 7) % 7;
  if (diff === 0) diff = 7;
  return addDays(getTodayISO(), diff);
}

function parseTimeMention(raw: string): string | null {
  const match = raw.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const mins = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  if (hour > 23 || mins > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function parseNaturalLanguageCommand(
  query: string,
  ctx: {
    appointments: Appointment[];
    patients: Patient[];
    providers: Provider[];
    services: Service[];
  }
): NaturalLanguageAction[] {
  const q = query.trim().toLowerCase();
  const actions: NaturalLanguageAction[] = [];

  if (!q) {
    const unconfirmed = ctx.appointments.filter((a) => a.status === 'booked');
    const open = ctx.appointments.find(
      (a) => a.status === 'cancelled' || a.status === 'no_show'
    );
    if (unconfirmed.length > 0) {
      actions.push({
        id: 'quick_unconfirmed',
        label: `Show ${unconfirmed.length} unconfirmed appointments`,
        detail: 'Filter upcoming visits awaiting confirmation',
        kind: 'filter_unconfirmed',
        payload: { route: '/app/appointments?status=booked' },
      });
    }
    if (open && ctx.patients[0]) {
      actions.push({
        id: 'quick_backfill',
        label: `Fill ${open.startTime} cancelled slot with ${ctx.patients[0].name}`,
        detail: `${open.serviceName} · ${open.providerName}`,
        kind: 'backfill_slot',
        payload: {
          sourceAppointmentId: open.id,
          patientId: ctx.patients[0].id,
        },
      });
    }
    actions.push(
      {
        id: 'quick_noshows',
        label: 'Show last month’s no-shows',
        detail: 'Open Reports focused on no-show trend and patients',
        kind: 'show_noshows',
        payload: { route: '/app/reports?focus=noshows' },
      },
      {
        id: 'quick_settings',
        label: 'Open clinic schedule and reminders',
        detail: 'Edit hours, services, and WhatsApp sequence',
        kind: 'navigate',
        payload: { route: '/app/settings' },
      }
    );
    return actions;
  }

  // Pattern 1: "move / reschedule [patient] to [day] [time]"
  if (/(move|reschedule|shift)\b/.test(q)) {
    const matchedApt =
      ctx.appointments.find((a) => {
        const last = a.patientName.toLowerCase().split(/\s+/).pop() ?? '';
        return (
          q.includes(a.patientName.toLowerCase()) ||
          (last.length >= 3 && q.includes(last))
        );
      }) ?? ctx.appointments.find((a) => a.status === 'booked' || a.status === 'confirmed');

    let targetDate = addDays(getTodayISO(), 1);
    if (q.includes('tomorrow')) {
      targetDate = addDays(getTodayISO(), 1);
    } else if (q.includes('today')) {
      targetDate = getTodayISO();
    } else {
      for (const [word, dayIdx] of Object.entries(WEEKDAY_INDEX)) {
        if (q.includes(word)) {
          targetDate = nextWeekdayISO(dayIdx);
          break;
        }
      }
    }
    const targetTime = parseTimeMention(q) ?? '14:00';

    if (matchedApt) {
      actions.push({
        id: `cmd_move_${matchedApt.id}`,
        label: `Move ${matchedApt.patientName} to ${formatLongDate(targetDate)} at ${targetTime}`,
        detail: `Currently ${formatLongDate(matchedApt.date)} at ${matchedApt.startTime} · ${matchedApt.serviceName}`,
        kind: 'reschedule',
        payload: {
          appointmentId: matchedApt.id,
          date: targetDate,
          startTime: targetTime,
        },
      });
    }
  }

  // Pattern 2: "who hasn't confirmed" / "unconfirmed"
  if (/(unconfirm|hasn't confirm|not confirm|pending|remind)/.test(q)) {
    const unconfirmed = ctx.appointments.filter((a) => a.status === 'booked');
    actions.push({
      id: 'cmd_filter_unconfirmed',
      label: `Open ${unconfirmed.length} unconfirmed appointments`,
      detail:
        unconfirmed
          .slice(0, 3)
          .map((a) => `${a.patientName} (${a.startTime})`)
          .join(', ') || 'All upcoming visits are confirmed.',
      kind: 'filter_unconfirmed',
      payload: { route: '/app/appointments?status=booked' },
    });
    if (unconfirmed.length > 0) {
      actions.push({
        id: 'cmd_send_unconfirmed',
        label: `Send WhatsApp reminders to ${unconfirmed.length} unconfirmed patients`,
        detail: 'Sends one-tap confirm link immediately',
        kind: 'send_reminders',
      });
    }
  }

  // Pattern 3: "no-show" / "missed" / "revenue" / "report"
  if (/(no-show|noshow|missed|revenue|report|month)/.test(q)) {
    actions.push({
      id: 'cmd_reports_noshows',
      label: 'Open no-show and revenue recovery report',
      detail: 'View 30-day trend, top no-show patients, and provider rates',
      kind: 'show_noshows',
      payload: { route: '/app/reports?focus=noshows' },
    });
    actions.push({
      id: 'cmd_patients_noshows',
      label: 'Filter patients with prior no-shows',
      detail: 'Jump directly to patients list sorted by no-show count',
      kind: 'navigate',
      payload: { route: '/app/patients?filter=noshow' },
    });
  }

  // Pattern 4: "fill" / "backfill" / "cancel" / "waitlist"
  if (/(fill|backfill|waitlist|empty|cancel)/.test(q)) {
    const open = ctx.appointments.find(
      (a) => a.status === 'cancelled' || a.status === 'no_show'
    );
    const candidate = ctx.patients[0];
    if (open && candidate) {
      actions.push({
        id: `cmd_backfill_${open.id}`,
        label: `Backfill ${open.startTime} slot with ${candidate.name}`,
        detail: `${open.serviceName} with ${open.providerName}`,
        kind: 'backfill_slot',
        payload: {
          sourceAppointmentId: open.id,
          patientId: candidate.id,
        },
      });
    }
  }

  // Pattern 5: Patient direct lookup
  const matchedPatients = ctx.patients
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.phone.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''))
    )
    .slice(0, 3);
  for (const p of matchedPatients) {
    actions.push({
      id: `cmd_pat_${p.id}`,
      label: `Open patient record: ${p.name}`,
      detail: `${p.phone} · ${p.totalVisits} visits · ${p.noShowCount} no-shows`,
      kind: 'navigate',
      payload: { route: `/app/patients?q=${encodeURIComponent(p.name)}` },
    });
  }

  // Pattern 6: Role / page navigation
  if (/(setting|hour|schedule|calendar|dischub|payment|team)/.test(q)) {
    actions.push({
      id: 'cmd_nav_settings',
      label: 'Open Clinic Settings',
      detail: 'Hours, services, reminders, and local deposit rails',
      kind: 'navigate',
      payload: { route: '/app/settings' },
    });
  }
  if (/(owner|month-end|executive)/.test(q)) {
    actions.push({
      id: 'cmd_role_owner',
      label: 'Switch workspace to Owner view',
      detail: 'Prioritises revenue recovered and no-show trends',
      kind: 'switch_role',
      payload: { role: 'owner' },
    });
  }
  if (/(reception|front desk|morning)/.test(q)) {
    actions.push({
      id: 'cmd_role_reception',
      label: 'Switch workspace to Reception view',
      detail: 'Prioritises today’s unconfirmed list and backfill',
      kind: 'switch_role',
      payload: { role: 'reception' },
    });
  }

  if (actions.length === 0) {
    actions.push({
      id: 'cmd_fallback_search',
      label: `Search appointments for "${query.trim()}"`,
      detail: 'Open appointments register filtered by this text',
      kind: 'navigate',
      payload: { route: `/app/appointments?q=${encodeURIComponent(query.trim())}` },
    });
  }

  return actions;
}

export interface ParsedAvailabilityRule {
  weekly: Record<DayKey, TimeRange[]>;
  summary: string;
  closedPublicHolidays: boolean;
}

export function parseAvailabilityRule(
  input: string,
  base?: ProviderAvailability['weekly']
): ParsedAvailabilityRule {
  const lower = input.toLowerCase();
  const allDays: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

  let activeDays: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
  if (/mon\s*[-–to]+\s*sat/.test(lower)) {
    activeDays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  } else if (/mon\s*[-–to]+\s*sun|every\s*day|7\s*days/.test(lower)) {
    activeDays = [...allDays];
  } else if (/mon\s*[-–to]+\s*thu/.test(lower)) {
    activeDays = ['mon', 'tue', 'wed', 'thu'];
  }

  // Parse hours like "8-5", "08:00 to 17:00", "8am-4:30pm"
  let start = '08:00';
  let end = '17:00';
  const rangeMatch = lower.match(
    /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/
  );
  if (rangeMatch) {
    let sh = Number(rangeMatch[1]);
    const sm = Number(rangeMatch[2] ?? '0');
    const sMer = rangeMatch[3];
    let eh = Number(rangeMatch[4]);
    const em = Number(rangeMatch[5] ?? '0');
    const eMer = rangeMatch[6];

    if (sMer === 'pm' && sh < 12) sh += 12;
    if (eMer === 'pm' && eh < 12) eh += 12;
    if (!eMer && eh < sh && eh <= 11) eh += 12;
    if (sh >= 0 && sh <= 23 && eh > sh && eh <= 23) {
      start = `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`;
      end = `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
    }
  }

  const weekly: Record<DayKey, TimeRange[]> = {
    mon: [],
    tue: [],
    wed: [],
    thu: [],
    fri: [],
    sat: [],
    sun: [],
  };

  for (const d of allDays) {
    if (activeDays.includes(d)) {
      weekly[d] = [{ start, end }];
    } else if (base && lower.includes('keep sat') && d === 'sat') {
      weekly[d] = base.sat;
    } else {
      weekly[d] = [];
    }
  }

  // Optional Saturday half-day mention
  if (/sat(urday)?\s*(half|morning|8\s*[-–]\s*12|9\s*[-–]\s*1)/.test(lower)) {
    weekly.sat = [{ start: '08:30', end: '12:30' }];
  }

  const closedPublicHolidays = /public holiday|holiday/.test(lower);
  const dayLabel =
    activeDays.length === 5
      ? 'Mon–Fri'
      : activeDays.length === 6
      ? 'Mon–Sat'
      : activeDays.length === 7
      ? 'Daily'
      : 'Mon–Thu';

  return {
    weekly,
    closedPublicHolidays,
    summary: `${dayLabel} ${start}–${end}${
      weekly.sat.length > 0 && activeDays.length === 5 ? ', Sat 08:30–12:30' : ''
    }${closedPublicHolidays ? ', closed on public holidays' : ''}`,
  };
}
