import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Plus, Send } from 'lucide-react';
import { motion } from 'motion/react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Appointment, AppointmentStatus } from '../../packages/core/schemas/remindwell';
import {
  addDays,
  formatCurrency,
  formatLongDate,
  formatRelativeTimestamp,
  getTodayISO,
} from '../../packages/core/utils/format';
import {
  Button,
  Drawer,
  FlatCheck,
  SelectInput,
  StatusPill,
  TextInput,
  Timeline,
  TimelineSkeleton,
  useToast,
} from '../../packages/ui';
import { RW_SPRING_SNAPPY } from '../../packages/ui/motion';
import { useWorkspace } from '../../shells/WorkspaceContext';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function TodayPage() {
  const { showToast } = useToast();
  const {
    loading,
    branch,
    todayAppointments,
    tomorrowAppointments,
    patients,
    providers,
    services,
    roleMode,
    proposals,
    approveProposal,
    dismissProposal,
    refreshWorkspace,
  } = useWorkspace();

  const [dayView, setDayView] = useState<'today' | 'tomorrow'>('today');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedApt, setSelectedApt] = useState<Appointment | null>(null);
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('14:00');
  const [waitlistSlot, setWaitlistSlot] = useState<Appointment | null>(null);
  const [newBookingOpen, setNewBookingOpen] = useState(false);

  const [nbPatientId, setNbPatientId] = useState('');
  const [nbServiceId, setNbServiceId] = useState('');
  const [nbProviderId, setNbProviderId] = useState('');
  const [nbTime, setNbTime] = useState('10:00');
  const [nbSaving, setNbSaving] = useState(false);

  const [optimisticStatus, setOptimisticStatus] = useState<Record<string, AppointmentStatus>>({});

  const activeDateISO = dayView === 'today' ? getTodayISO() : addDays(getTodayISO(), 1);
  const rawAppointments = dayView === 'today' ? todayAppointments : tomorrowAppointments;

  const appointments = useMemo(
    () =>
      rawAppointments
        .map((a) =>
          optimisticStatus[a.id] ? { ...a, status: optimisticStatus[a.id] } : a
        )
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [rawAppointments, optimisticStatus]
  );

  usePageMeta({
    title: `Today — ${branch?.name ?? 'Remindwell'}`,
    description: 'Daily clinic schedule, unconfirmed queue, and automatic backfill.',
    canonicalPath: '/app',
  });

  const activeSchedule = appointments.filter(
    (a) => a.status !== 'cancelled' && a.status !== 'no_show'
  );
  const openSlots = appointments.filter(
    (a) => a.status === 'cancelled' || a.status === 'no_show'
  );
  const unconfirmedCount = activeSchedule.filter((a) => a.status === 'booked').length;
  const confirmedCount = activeSchedule.filter(
    (a) => a.status === 'confirmed' || a.status === 'attended'
  ).length;
  const bookedPatientIds = new Set(activeSchedule.map((a) => a.patientId));
  const waitlistCandidates = patients
    .filter((p) => !bookedPatientIds.has(p.id))
    .sort((a, b) => a.noShowCount - b.noShowCount || b.totalVisits - a.totalVisits);

  const backfillProposal = proposals.find(
    (p) => p.kind === 'backfill' && p.status === 'proposed'
  );
  const reminderProposal = proposals.find(
    (p) => p.kind === 'reminder' && p.status === 'proposed'
  );
  const depositProposal = proposals.find(
    (p) => p.kind === 'deposit' && p.status === 'proposed'
  );

  const nextUp =
    activeSchedule.find((a) => a.status === 'confirmed' || a.status === 'booked') ??
    activeSchedule[0] ??
    null;
  const nextUpProvider = nextUp
    ? providers.find((p) => p.id === nextUp.providerId)
    : undefined;

  const handleStatusChange = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    const prevStatus = apt.status;
    setOptimisticStatus((m) => ({ ...m, [apt.id]: nextStatus }));
    setBusyId(apt.id);
    try {
      await remindwellApi.updateAppointmentStatus(apt.id, nextStatus);
      await refreshWorkspace();
      setOptimisticStatus((m) => {
        const copy = { ...m };
        delete copy[apt.id];
        return copy;
      });
      if (selectedApt?.id === apt.id) {
        setSelectedApt((curr) => (curr ? { ...curr, status: nextStatus } : null));
      }
      showToast(`${apt.patientName} marked ${nextStatus.replace('_', ' ')}.`, 'success', {
        onUndo: async () => {
          await remindwellApi.updateAppointmentStatus(apt.id, prevStatus);
          await refreshWorkspace();
        },
      });
    } catch {
      setOptimisticStatus((m) => {
        const copy = { ...m };
        delete copy[apt.id];
        return copy;
      });
      showToast('Status update failed. Reverted.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleApt) return;
    const prevDate = rescheduleApt.date;
    const prevTime = rescheduleApt.startTime;
    setBusyId(rescheduleApt.id);
    try {
      await remindwellApi.rescheduleAppointment(
        rescheduleApt.id,
        rescheduleDate,
        rescheduleTime
      );
      await refreshWorkspace();
      const targetId = rescheduleApt.id;
      const targetName = rescheduleApt.patientName;
      setRescheduleApt(null);
      showToast(
        `Moved ${targetName} to ${formatLongDate(rescheduleDate)} at ${rescheduleTime}.`,
        'success',
        {
          onUndo: async () => {
            await remindwellApi.rescheduleAppointment(targetId, prevDate, prevTime);
            await refreshWorkspace();
          },
        }
      );
    } catch {
      showToast('Could not reschedule appointment.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleManualBackfill = async (sourceId: string, patientId: string, patientName: string) => {
    setBusyId(sourceId);
    try {
      const created = await remindwellApi.backfillSlot({
        sourceAppointmentId: sourceId,
        patientId,
      });
      await refreshWorkspace();
      setWaitlistSlot(null);
      showToast(`Filled open slot with ${patientName}.`, 'success', {
        onUndo: async () => {
          await remindwellApi.updateAppointmentStatus(created.id, 'cancelled');
          await refreshWorkspace();
        },
      });
    } catch {
      showToast('Could not fill slot.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleResendLink = async (apt: Appointment) => {
    setBusyId(apt.id);
    try {
      await remindwellApi.resendConfirmLink(apt.id);
      await refreshWorkspace();
      showToast(`Confirmation link resent to ${apt.patientName}.`, 'success');
    } catch {
      showToast('Could not resend link.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyBookingLink = async () => {
    const url = `${window.location.origin}/book/${branch?.slug ?? 'avondale-main'}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Booking link copied.', 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const patient = patients.find((p) => p.id === (nbPatientId || patients[0]?.id));
    const service = services.find((s) => s.id === (nbServiceId || services[0]?.id));
    const provider = providers.find((p) => p.id === (nbProviderId || providers[0]?.id));
    if (!patient || !service || !provider) return;
    setNbSaving(true);
    try {
      const created = await remindwellApi.createAppointment({
        date: activeDateISO,
        startTime: nbTime,
        patientId: patient.id,
        serviceId: service.id,
        providerId: provider.id,
      });
      await refreshWorkspace();
      setNewBookingOpen(false);
      showToast(`Booked ${patient.name} at ${nbTime}.`, 'success', {
        onUndo: async () => {
          await remindwellApi.updateAppointmentStatus(created.id, 'cancelled');
          await refreshWorkspace();
        },
      });
    } catch {
      showToast('Could not add booking.', 'error');
    } finally {
      setNbSaving(false);
    }
  };

  const ownerSummaryBlock = (
    <section
      key="owner-summary"
      aria-label="Month-end financial summary"
      className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2521] to-[#0A1A17] rw-specular-rim overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#15302B] flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
            Month-end owner focus
          </span>
          <h2 className="font-display text-[20px] font-semibold text-[#FAF8F5] mt-0.5">
            Revenue recovered & attendance pace
          </h2>
        </div>
        <Link
          to="/app/reports"
          className="text-[13px] font-medium text-[#A7F3D0] hover:underline underline-offset-4"
        >
          Full report →
        </Link>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#15302B]">
        <div className="p-4 sm:p-5">
          <div className="font-mono tabular-nums text-[26px] font-semibold text-[#A7F3D0]">$1,840</div>
          <div className="text-[12px] text-[#78938C] mt-1">Recovered this month</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="font-mono tabular-nums text-[26px] font-semibold text-[#FAF8F5]">93.4%</div>
          <div className="text-[12px] text-[#78938C] mt-1">Confirmation rate</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="font-mono tabular-nums text-[26px] font-semibold text-[#FAF8F5]">4.1%</div>
          <div className="text-[12px] text-[#78938C] mt-1">No-show rate (-4.8 pts)</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="font-mono tabular-nums text-[26px] font-semibold text-[#FAF8F5]">
            {confirmedCount}/{Math.max(1, activeSchedule.length)}
          </div>
          <div className="text-[12px] text-[#78938C] mt-1">Confirmed on screen</div>
        </div>
      </div>
    </section>
  );

  const clinicianNextUpBlock = nextUp ? (
    <section
      key="clinician-next"
      aria-label="Next patient"
      className="rw-gloss-card rounded-[12px] border border-[#225C50] bg-gradient-to-b from-[#113D34]/85 to-[#0B2923]/90 rw-specular-rim p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {nextUpProvider?.avatarUrl && (
          <img
            src={nextUpProvider.avatarUrl}
            alt={nextUpProvider.name}
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-[10px] object-cover object-top border border-[#195346] shrink-0 hidden sm:block"
          />
        )}
        <div className="min-w-0">
          <span className="font-mono tabular-nums text-[11px] uppercase tracking-wider text-[#5EEAD4]">
            Next in room · {nextUp.startTime}
          </span>
          <h2 className="font-display text-[22px] font-semibold text-[#FAF8F5] mt-0.5 truncate">
            {nextUp.patientName}
          </h2>
          <p className="text-[14px] text-[#A7F3D0] mt-0.5 truncate">
            {nextUp.serviceName} · {nextUp.providerName} · {nextUp.durationMinutes} min
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Button
          variant="mint"
          tone="dark"
          size="md"
          disabled={busyId === nextUp.id}
          onClick={() => void handleStatusChange(nextUp, 'attended')}
        >
          Mark attended
        </Button>
        <Button
          variant="secondary"
          tone="dark"
          size="md"
          onClick={() => setSelectedApt(nextUp)}
        >
          Details
        </Button>
      </div>
    </section>
  ) : null;

  const needsYouBlock = (
    <section key="needs-you" aria-label="Needs your approval" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#78938C]">
          Needs you
        </h2>
        <span className="font-mono tabular-nums text-[12px] text-[#78938C]">
          {unconfirmedCount} unconfirmed · {openSlots.length} open
        </span>
      </div>

      {backfillProposal && (
        <div className="rw-gloss-card rounded-[12px] border border-[#225C50] bg-gradient-to-b from-[#10322B] to-[#0A201B] rw-specular-rim p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
              Waitlist match ready
            </div>
            <p className="text-[15px] font-semibold text-[#FAF8F5] mt-1">
              {backfillProposal.headline}
            </p>
            <p className="text-[13px] text-[#9DB5AF] mt-0.5">
              {backfillProposal.detail} · {backfillProposal.reason}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              size="sm"
              tone="dark"
              variant="mint"
              onClick={() => void approveProposal(backfillProposal)}
            >
              Approve
            </Button>
            <Button
              size="sm"
              tone="dark"
              variant="secondary"
              onClick={() => {
                const slot = [...todayAppointments, ...tomorrowAppointments].find(
                  (a) => a.id === backfillProposal.sourceAppointmentId
                );
                if (slot) setWaitlistSlot(slot);
              }}
            >
              See all
            </Button>
            <Button
              size="sm"
              tone="dark"
              variant="ghost"
              onClick={() => dismissProposal(backfillProposal.id)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {(reminderProposal || depositProposal) && (
        <div className="grid sm:grid-cols-2 gap-3">
          {reminderProposal && (
            <div className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#091916] rw-specular-rim p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-[14px] font-semibold text-[#FAF8F5]">
                  {reminderProposal.headline}
                </div>
                <p className="text-[12px] text-[#78938C] mt-1">
                  {reminderProposal.detail}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-[#15302B]">
                <Button
                  size="sm"
                  tone="dark"
                  variant="primary"
                  onClick={() => void approveProposal(reminderProposal)}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  tone="dark"
                  variant="ghost"
                  onClick={() => dismissProposal(reminderProposal.id)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          {depositProposal && (
            <div className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#091916] rw-specular-rim p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-[14px] font-semibold text-[#FAF8F5]">
                  {depositProposal.headline}
                </div>
                <p className="text-[12px] text-[#78938C] mt-1">
                  {depositProposal.detail}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-[#15302B]">
                <Button
                  size="sm"
                  tone="dark"
                  variant="secondary"
                  onClick={() => void approveProposal(depositProposal)}
                >
                  Send prompt
                </Button>
                <Button
                  size="sm"
                  tone="dark"
                  variant="ghost"
                  onClick={() => dismissProposal(depositProposal.id)}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {!backfillProposal && !reminderProposal && !depositProposal && (
        <div className="rounded-[10px] border border-[#1A3933] bg-[#0C1E1B] px-4 py-3 flex items-center gap-2.5 text-[13px] text-[#9DB5AF]">
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-[6px] bg-[#0D352D] text-[#A7F3D0]">
            <FlatCheck size={11} strokeWidth={3} />
          </span>
          All reminders, deposits, and open slots are settled.
        </div>
      )}
    </section>
  );

  const timelineBlock = (
    <section key="timeline" aria-label="Appointment timeline" className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-mono tabular-nums text-[11px] uppercase tracking-[0.12em] text-[#78938C]">
          Schedule · {activeSchedule.length} visits
        </h2>
        <span className="text-[12px] text-[#78938C] md:hidden">
          Swipe row left for quick status
        </span>
      </div>

      {loading ? (
        <TimelineSkeleton rows={5} />
      ) : appointments.length === 0 ? (
        <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-8 text-center space-y-4">
          <p className="font-display text-[22px] text-[#FAF8F5]">
            No appointments today — share your booking link
          </p>
          <p className="text-[14px] text-[#78938C] max-w-[420px] mx-auto">
            Patients pick a 15-minute slot on their phone without creating an account.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="mint"
              tone="dark"
              onClick={() => void handleCopyBookingLink()}
            >
              <Copy className="w-4 h-4" aria-hidden="true" />
              Copy booking link
            </Button>
            <Button
              variant="secondary"
              tone="dark"
              onClick={() => setNewBookingOpen(true)}
            >
              Add manually
            </Button>
          </div>
        </div>
      ) : (
        <Timeline
          appointments={appointments}
          busyId={busyId}
          onSelect={(apt) => setSelectedApt(apt)}
          onStatusChange={(apt, status) => void handleStatusChange(apt, status)}
          onReschedule={(apt) => {
            setRescheduleApt(apt);
            setRescheduleDate(apt.date);
            setRescheduleTime(apt.startTime);
          }}
        />
      )}
    </section>
  );

  const orderedSections =
    roleMode === 'owner'
      ? [ownerSummaryBlock, needsYouBlock, timelineBlock]
      : roleMode === 'clinician'
      ? [clinicianNextUpBlock, timelineBlock, needsYouBlock]
      : [needsYouBlock, timelineBlock];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[12px] text-[#78938C]">
            {branch?.name ?? 'Clinic'} ·{' '}
            {roleMode === 'reception'
              ? 'Morning reception order'
              : roleMode === 'owner'
              ? 'Month-end owner order'
              : 'Clinician room order'}
          </p>
          <h1 className="font-display text-[28px] sm:text-[36px] font-semibold leading-tight text-[#FAF8F5] mt-1">
            {dayView === 'today' ? 'Today' : 'Tomorrow'}, {formatLongDate(activeDateISO)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Choose day"
            className="inline-flex rounded-[9px] border border-[#1E4039] bg-[#091916] p-1 rw-specular-rim"
          >
            {(['today', 'tomorrow'] as const).map((view) => {
              const active = dayView === view;
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => setDayView(view)}
                  className={`relative px-3 py-1.5 text-[13px] font-medium rounded-[7px] cursor-pointer transition-colors ${
                    active ? 'text-[#FAF8F5]' : 'text-[#9DB5AF] hover:text-[#FAF8F5]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="today-day-pill"
                      transition={RW_SPRING_SNAPPY}
                      className="absolute inset-0 rounded-[7px] bg-gradient-to-b from-[#138A80] to-[#0F766E] border border-[#22A89C] rw-gloss-btn"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 capitalize">{view}</span>
                </button>
              );
            })}
          </div>

          <Button
            variant="secondary"
            tone="dark"
            size="sm"
            onClick={() => setNewBookingOpen(true)}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New booking
          </Button>
        </div>
      </div>

      {orderedSections}

      {/* Appointment Detail Drawer */}
      <Drawer
        open={Boolean(selectedApt)}
        onClose={() => setSelectedApt(null)}
        title={selectedApt?.patientName ?? ''}
        subtitle={
          selectedApt
            ? `${selectedApt.refCode} · ${formatLongDate(selectedApt.date)} at ${selectedApt.startTime}`
            : undefined
        }
        footer={
          selectedApt && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                tone="dark"
                variant="secondary"
                onClick={() => void handleResendLink(selectedApt)}
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Resend confirm link
              </Button>
              <Button
                size="sm"
                tone="dark"
                variant="primary"
                onClick={() => {
                  const apt = selectedApt;
                  setSelectedApt(null);
                  setRescheduleApt(apt);
                  setRescheduleDate(apt.date);
                  setRescheduleTime(apt.startTime);
                }}
              >
                Reschedule
              </Button>
            </div>
          )
        }
      >
        {selectedApt && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <StatusPill status={selectedApt.status} />
              <span className="font-mono tabular-nums text-[14px] text-[#9DB5AF]">
                {formatCurrency(selectedApt.priceCents)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-[10px] border border-[#1A3933] bg-[#071412] p-4 text-[13px]">
              <div>
                <dt className="text-[#78938C]">Service</dt>
                <dd className="text-[#FAF8F5] font-medium mt-0.5">{selectedApt.serviceName}</dd>
              </div>
              <div>
                <dt className="text-[#78938C]">Clinician</dt>
                <dd className="text-[#FAF8F5] font-medium mt-0.5">{selectedApt.providerName}</dd>
              </div>
              <div>
                <dt className="text-[#78938C]">Phone</dt>
                <dd className="font-mono text-[#FAF8F5] mt-0.5">{selectedApt.patientPhone}</dd>
              </div>
              <div>
                <dt className="text-[#78938C]">Deposit</dt>
                <dd className="text-[#FAF8F5] mt-0.5">
                  {selectedApt.depositAmountCents
                    ? `${formatCurrency(selectedApt.depositAmountCents)} · ${
                        selectedApt.depositPaid ? 'Paid' : 'Pending'
                      }`
                    : 'Not required'}
                </dd>
              </div>
            </dl>

            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#78938C] mb-2">
                Update status
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['confirmed', 'attended', 'no_show', 'cancelled'] as AppointmentStatus[]).map(
                  (st) => (
                    <Button
                      key={st}
                      size="sm"
                      tone="dark"
                      variant={selectedApt.status === st ? 'mint' : 'secondary'}
                      onClick={() => void handleStatusChange(selectedApt, st)}
                    >
                      {st.replace('_', ' ')}
                    </Button>
                  )
                )}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#78938C] mb-2">
                Activity
              </p>
              {selectedApt.history.length === 0 ? (
                <p className="text-[13px] text-[#78938C]">No activity logged yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {selectedApt.history.map((h) => (
                    <li
                      key={h.id}
                      className="rounded-[8px] border border-[#1A3933] bg-[#071412] p-3 text-[13px]"
                    >
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-[#FAF8F5]">{h.action}</span>
                        <span className="font-mono text-[11px] text-[#78938C]">
                          {formatRelativeTimestamp(h.timestamp)}
                        </span>
                      </div>
                      <p className="text-[#9DB5AF] text-[12px] mt-1">{h.detail}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Reschedule Drawer */}
      <Drawer
        open={Boolean(rescheduleApt)}
        onClose={() => setRescheduleApt(null)}
        title="Reschedule visit"
        subtitle={rescheduleApt?.patientName}
      >
        <form onSubmit={handleRescheduleSubmit} className="space-y-4">
          <TextInput
            label="New date"
            type="date"
            required
            value={rescheduleDate}
            onChange={(e) => setRescheduleDate(e.target.value)}
          />
          <TextInput
            label="New time"
            type="time"
            required
            value={rescheduleTime}
            onChange={(e) => setRescheduleTime(e.target.value)}
          />
          <Button type="submit" variant="mint" tone="dark" fullWidth loading={Boolean(busyId)}>
            Save new time
          </Button>
        </form>
      </Drawer>

      {/* Waitlist All Candidates Drawer */}
      <Drawer
        open={Boolean(waitlistSlot)}
        onClose={() => setWaitlistSlot(null)}
        title="Fill open slot"
        subtitle={
          waitlistSlot
            ? `${formatLongDate(waitlistSlot.date)} · ${waitlistSlot.startTime} · ${waitlistSlot.serviceName}`
            : undefined
        }
      >
        <div className="space-y-2.5">
          <p className="text-[13px] text-[#9DB5AF]">
            Ordered by attendance reliability. Tapping Assign updates the schedule and can be undone.
          </p>
          {waitlistCandidates.slice(0, 6).map((p) => (
            <div
              key={p.id}
              className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-[#FAF8F5] truncate">
                  {p.name}
                </div>
                <div className="font-mono tabular-nums text-[12px] text-[#78938C] mt-0.5">
                  {p.totalVisits} visits · {p.noShowCount} no-shows
                </div>
              </div>
              <Button
                size="sm"
                tone="dark"
                variant="mint"
                disabled={!waitlistSlot || busyId === waitlistSlot.id}
                onClick={() =>
                  waitlistSlot && void handleManualBackfill(waitlistSlot.id, p.id, p.name)
                }
              >
                Assign
              </Button>
            </div>
          ))}
        </div>
      </Drawer>

      {/* Quick New Booking Drawer */}
      <Drawer
        open={newBookingOpen}
        onClose={() => setNewBookingOpen(false)}
        title="Add appointment"
        subtitle={`For ${formatLongDate(activeDateISO)}`}
      >
        <form onSubmit={handleQuickCreate} className="space-y-4">
          <SelectInput
            label="Patient"
            value={nbPatientId || patients[0]?.id || ''}
            onChange={(e) => setNbPatientId(e.target.value)}
            options={patients.map((p) => ({ value: p.id, label: `${p.name} (${p.phone})` }))}
          />
          <SelectInput
            label="Service"
            value={nbServiceId || services[0]?.id || ''}
            onChange={(e) => setNbServiceId(e.target.value)}
            options={services.map((s) => ({
              value: s.id,
              label: `${s.name} · ${s.durationMinutes}m`,
            }))}
          />
          <SelectInput
            label="Clinician"
            value={nbProviderId || providers[0]?.id || ''}
            onChange={(e) => setNbProviderId(e.target.value)}
            options={providers.map((p) => ({ value: p.id, label: p.name }))}
          />
          <TextInput
            label="Start time"
            type="time"
            required
            value={nbTime}
            onChange={(e) => setNbTime(e.target.value)}
          />
          <Button type="submit" variant="mint" tone="dark" fullWidth loading={nbSaving}>
            Create appointment
          </Button>
        </form>
      </Drawer>
    </div>
  );
}
