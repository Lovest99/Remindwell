import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Copy,
  Check,
  ArrowRight,
  Clock,
  UserPlus,
  CalendarClock,
  Send,
  AlertCircle,
  Layers,
  Plus,
} from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type {
  Appointment,
  AppointmentStatus,
  Branch,
  DischubPaymentMethod,
  Patient,
  Provider,
  Service,
  TimeSlot,
} from '../../packages/core/schemas/remindwell';
import {
  addDays,
  formatCurrency,
  formatLongDate,
  formatRelativeTimestamp,
  getTodayISO,
} from '../../packages/core/utils/format';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  DateStrip,
  Dialog,
  DISCHUB_METHODS,
  Drawer,
  PaymentMethodLogo,
  SelectInput,
  SlotGrid,
  StatusPill,
  TextInput,
  Timeline,
  TimelineSkeleton,
  useToast,
} from '../../packages/ui';

type TodayFilter = 'all' | 'booked' | 'confirmed' | 'attended' | 'open';

export function TodayPage() {
  const { showToast } = useToast();
  const todayISO = useMemo(() => getTodayISO(), []);
  const tomorrowISO = useMemo(() => addDays(todayISO, 1), [todayISO]);

  const [dayMode, setDayMode] = useState<'today' | 'tomorrow'>('today');
  const [statusFilter, setStatusFilter] = useState<TodayFilter>('all');
  const activeDate = dayMode === 'today' ? todayISO : tomorrowISO;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [mobileUnscheduledOpen, setMobileUnscheduledOpen] = useState(false);
  const [selectedApt, setSelectedApt] = useState<Appointment | null>(null);

  // New Appointment drawer
  const [newAptOpen, setNewAptOpen] = useState(false);
  const [savingNewApt, setSavingNewApt] = useState(false);
  const [newAptError, setNewAptError] = useState('');
  const [newAptForm, setNewAptForm] = useState({
    patientId: '',
    serviceId: '',
    providerId: '',
    date: todayISO,
    startTime: '10:00',
    collectDeposit: false,
    paymentMethod: 'ecocash' as DischubPaymentMethod,
  });

  // Reschedule drawer
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(todayISO);
  const [rescheduleSlots, setRescheduleSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [chosenSlot, setChosenSlot] = useState<string | null>(null);
  const [savingReschedule, setSavingReschedule] = useState(false);

  // Backfill modal
  const [backfillSource, setBackfillSource] = useState<Appointment | null>(null);
  const [backfillPatientId, setBackfillPatientId] = useState<string>('');
  const [savingBackfill, setSavingBackfill] = useState(false);

  const loadDay = useCallback(async (isoDate: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await remindwellApi.getTodayDashboard(isoDate);
      setBranch(res.branch);
      setAppointments(res.appointments);
      setProviders(res.providers);
      setServices(res.services);
      setPatients(res.patients);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load daily schedule.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setStatusFilter('all');
    loadDay(activeDate);
  }, [activeDate, loadDay]);

  const unscheduledSlots = useMemo(
    () => appointments.filter((a) => a.status === 'cancelled' || a.status === 'no_show'),
    [appointments]
  );

  const counts = useMemo(() => {
    const active = appointments.filter(
      (a) => a.status !== 'cancelled' && a.status !== 'no_show'
    ).length;
    const confirmed = appointments.filter((a) => a.status === 'confirmed').length;
    const attended = appointments.filter((a) => a.status === 'attended').length;
    const booked = appointments.filter(
      (a) => a.status === 'booked' || a.status === 'rescheduled'
    ).length;
    return { active, confirmed, attended, booked, open: unscheduledSlots.length };
  }, [appointments, unscheduledSlots.length]);

  const visibleAppointments = useMemo(() => {
    if (statusFilter === 'all') return appointments;
    if (statusFilter === 'booked') {
      return appointments.filter((a) => a.status === 'booked' || a.status === 'rescheduled');
    }
    if (statusFilter === 'confirmed') {
      return appointments.filter((a) => a.status === 'confirmed');
    }
    if (statusFilter === 'attended') {
      return appointments.filter((a) => a.status === 'attended');
    }
    return unscheduledSlots;
  }, [appointments, statusFilter, unscheduledSlots]);

  const bookingUrl = `${window.location.origin}/book/${branch?.slug ?? 'avondale-main'}`;

  const handleCopyBookingUrl = async () => {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopiedUrl(true);
      showToast('Booking page link copied', 'success');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      showToast('Copy failed — use the booking link directly', 'error');
    }
  };

  // Optimistic status update with rollback
  const handleQuickStatus = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    const previousList = appointments;
    const previousSelected = selectedApt;

    setAppointments((prev) =>
      prev.map((item) => (item.id === apt.id ? { ...item, status: nextStatus } : item))
    );
    if (selectedApt?.id === apt.id) {
      setSelectedApt({ ...selectedApt, status: nextStatus });
    }
    setPendingIds((prev) => new Set(prev).add(apt.id));

    try {
      const updated = await remindwellApi.updateAppointmentStatus(apt.id, nextStatus);
      setAppointments((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      if (selectedApt?.id === updated.id) {
        setSelectedApt(updated);
      }
      showToast(`${apt.patientName} marked as ${nextStatus.replace('_', ' ')}`, 'success');
    } catch (err) {
      setAppointments(previousList);
      setSelectedApt(previousSelected);
      showToast(
        err instanceof Error ? err.message : 'Could not update status — reverted.',
        'error'
      );
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(apt.id);
        return next;
      });
    }
  };

  const openRescheduleDrawer = (apt: Appointment) => {
    setRescheduleApt(apt);
    setRescheduleDate(apt.date);
    setChosenSlot(null);
  };

  useEffect(() => {
    if (!rescheduleApt) return;
    const svc = services.find((s) => s.id === rescheduleApt.serviceId);
    if (!svc) return;

    let active = true;
    setLoadingSlots(true);
    remindwellApi
      .getPublicSlots({
        branchSlug: branch?.slug ?? 'avondale-main',
        serviceSlug: svc.slug,
        providerId: rescheduleApt.providerId,
        date: rescheduleDate,
      })
      .then((res) => {
        if (!active) return;
        setRescheduleSlots(res.slots);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [rescheduleApt, rescheduleDate, services, branch?.slug]);

  const handleConfirmReschedule = async () => {
    if (!rescheduleApt || !chosenSlot) return;
    setSavingReschedule(true);
    try {
      await remindwellApi.rescheduleAppointment(rescheduleApt.id, rescheduleDate, chosenSlot);
      showToast(
        `Moved ${rescheduleApt.patientName} to ${formatLongDate(rescheduleDate)} at ${chosenSlot}`,
        'success'
      );
      setRescheduleApt(null);
      await loadDay(activeDate);
    } catch {
      showToast('Unable to reschedule appointment', 'error');
    } finally {
      setSavingReschedule(false);
    }
  };

  const handleResendLink = async (apt: Appointment) => {
    try {
      const { appointment, confirmUrl } = await remindwellApi.resendConfirmLink(apt.id);
      setSelectedApt(appointment);
      setAppointments((prev) => prev.map((a) => (a.id === appointment.id ? appointment : a)));
      try {
        await navigator.clipboard.writeText(confirmUrl);
      } catch {
        // clipboard optional
      }
      showToast('Confirmation link resent and copied to clipboard', 'success');
    } catch {
      showToast('Failed to resend link', 'error');
    }
  };

  const openNewAptDrawer = () => {
    const firstSvc = services[0];
    setNewAptForm({
      patientId: patients[0]?.id ?? '',
      serviceId: firstSvc?.id ?? '',
      providerId: firstSvc?.providerIds[0] ?? providers[0]?.id ?? '',
      date: activeDate,
      startTime: '11:30',
      collectDeposit: Boolean(firstSvc?.requireDeposit),
      paymentMethod: 'ecocash',
    });
    setNewAptError('');
    setNewAptOpen(true);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAptForm.patientId || !newAptForm.serviceId || !newAptForm.providerId) {
      setNewAptError('Select a patient, service, and clinician.');
      return;
    }
    setSavingNewApt(true);
    setNewAptError('');
    try {
      const created = await remindwellApi.createAppointment({
        patientId: newAptForm.patientId,
        serviceId: newAptForm.serviceId,
        providerId: newAptForm.providerId,
        date: newAptForm.date,
        startTime: newAptForm.startTime,
        status: 'confirmed',
        paymentMethod: newAptForm.collectDeposit ? newAptForm.paymentMethod : undefined,
      });
      setNewAptOpen(false);
      showToast(
        `Scheduled ${created.patientName} at ${created.startTime} (${created.refCode})`,
        'success'
      );
      await loadDay(activeDate);
    } catch (err) {
      setNewAptError(err instanceof Error ? err.message : 'Unable to create appointment.');
    } finally {
      setSavingNewApt(false);
    }
  };

  const openBackfill = (slot: Appointment) => {
    setBackfillSource(slot);
    setBackfillPatientId(patients[0]?.id ?? '');
  };

  const handleConfirmBackfill = async () => {
    if (!backfillSource || !backfillPatientId) return;
    setSavingBackfill(true);
    try {
      const created = await remindwellApi.backfillSlot({
        sourceAppointmentId: backfillSource.id,
        patientId: backfillPatientId,
      });
      showToast(`Backfilled ${created.startTime} with ${created.patientName}`, 'success');
      setBackfillSource(null);
      setMobileUnscheduledOpen(false);
      await loadDay(activeDate);
    } catch {
      showToast('Could not backfill slot', 'error');
    } finally {
      setSavingBackfill(false);
    }
  };

  const renderUnscheduledList = () => {
    if (unscheduledSlots.length === 0) {
      return (
        <div className="px-4 py-10 text-center">
          <p className="text-sm font-medium text-slate-800">No open slots to backfill</p>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Cancelled and no-show slots appear here so reception can rebook them fast.
          </p>
        </div>
      );
    }

    return (
      <div className="divide-y divide-slate-200/80">
        {unscheduledSlots.map((slot) => (
          <div key={slot.id} className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {slot.startTime} – {slot.endTime}
              </span>
              <StatusPill status={slot.status} />
            </div>
            <div className="text-xs text-slate-600 space-y-0.5">
              <p className="font-medium text-slate-800">{slot.serviceName}</p>
              <p>{slot.providerName}</p>
              <p className="text-slate-400">Previously {slot.patientName}</p>
            </div>
            <div className="pt-1">
              <Button size="sm" variant="primary" fullWidth onClick={() => openBackfill(slot)}>
                <UserPlus className="h-3.5 w-3.5" />
                Backfill slot
              </Button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
            {dayMode === 'today' ? 'Today' : 'Tomorrow'}, {formatLongDate(activeDate)}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {branch?.name ?? 'Avondale Medical & Dental'} · Daily schedule & slot backfill
          </p>
        </div>

        {/* Controls: Today/Tomorrow segmented switch + New Appointment + Mobile Unscheduled */}
        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="inline-flex items-center p-1 bg-slate-200/75 rounded-xl"
            role="group"
            aria-label="Select schedule day"
          >
            {(['today', 'tomorrow'] as const).map((mode) => {
              const active = dayMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDayMode(mode)}
                  className={`relative min-h-[38px] px-3.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="today-day-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{mode === 'today' ? 'Today' : 'Tomorrow'}</span>
                </button>
              );
            })}
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={openNewAptDrawer}
            className="bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 border-0"
          >
            <Plus className="h-4 w-4" />
            New visit
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleCopyBookingUrl}
            className="hidden sm:inline-flex"
          >
            {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedUrl ? 'Link copied' : 'Copy link'}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            onClick={() => setMobileUnscheduledOpen(true)}
          >
            <Layers className="h-4 w-4" />
            Open ({unscheduledSlots.length})
          </Button>
        </div>
      </div>

      {/* Single-elevation 4-column summary strip */}
      <div className="rounded-2xl border border-slate-200 bg-white grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 overflow-hidden shadow-xs">
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500">Scheduled</p>
          <p className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
            {counts.active}
          </p>
        </div>
        <div className="px-4 py-3.5 border-l border-slate-200/80 sm:border-l-0">
          <p className="text-xs text-slate-500">Confirmed</p>
          <p className="text-xl font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
            {counts.confirmed}
          </p>
        </div>
        <div className="px-4 py-3.5">
          <p className="text-xs text-slate-500">Attended</p>
          <p className="text-xl font-bold font-mono text-emerald-950 tabular-nums mt-0.5">
            {counts.attended}
          </p>
        </div>
        <div className="px-4 py-3.5 border-l border-slate-200/80 sm:border-l-0">
          <p className="text-xs text-slate-500">Open to backfill</p>
          <p className="text-xl font-bold font-mono text-amber-700 tabular-nums mt-0.5">
            {counts.open}
          </p>
        </div>
      </div>

      {/* Main split: Timeline + Right Rail Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 xl:col-span-9 min-w-0 space-y-3">
          {/* Zero-scroll wrapping quick filter grid */}
          {!loading && !error && appointments.length > 0 && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div
                className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto"
                role="tablist"
                aria-label="Filter today's appointments"
              >
                {(
                  [
                    { key: 'all', label: `All (${appointments.length})` },
                    { key: 'booked', label: `Awaiting (${counts.booked})` },
                    { key: 'confirmed', label: `Confirmed (${counts.confirmed})` },
                    { key: 'attended', label: `Attended (${counts.attended})` },
                    { key: 'open', label: `Open (${counts.open})` },
                  ] as Array<{ key: TodayFilter; label: string }>
                ).map((item) => {
                  const active = statusFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(item.key)}
                      className={`min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-slate-900 to-teal-950 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <p className="hidden md:block text-[11px] text-slate-400">
                Click any visit for history & patient link
              </p>
            </div>
          )}

          {loading ? (
            <TimelineSkeleton rows={6} />
          ) : error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-900">Unable to load schedule</p>
                  <p className="text-xs text-red-700 mt-0.5">{error}</p>
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => loadDay(activeDate)}>
                Retry
              </Button>
            </div>
          ) : appointments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center space-y-4">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-500">
                <Clock className="h-5 w-5" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <h2 className="text-base font-semibold text-slate-900">
                  No appointments {dayMode === 'today' ? 'today' : 'tomorrow'}.
                </h2>
                <p className="text-sm text-slate-500">
                  Share your booking page → let patients pick an open time directly.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <Button variant="primary" onClick={handleCopyBookingUrl}>
                  {copiedUrl ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedUrl ? 'Copied link' : 'Copy booking page'}
                </Button>
                <Link to={`/book/${branch?.slug ?? 'avondale-main'}`}>
                  <Button variant="secondary">
                    Open booking page
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          ) : visibleAppointments.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                No appointments in this filter
              </p>
              <Button size="sm" variant="secondary" onClick={() => setStatusFilter('all')}>
                Show all visits
              </Button>
            </div>
          ) : (
            <Timeline
              appointments={visibleAppointments}
              pendingIds={pendingIds}
              onQuickStatus={handleQuickStatus}
              onReschedule={openRescheduleDrawer}
              onSelectAppointment={setSelectedApt}
            />
          )}
        </section>

        {/* Desktop Right Rail: Unscheduled */}
        <aside
          aria-label="Unscheduled open slots"
          className="hidden lg:block lg:col-span-4 xl:col-span-3 rounded-2xl border border-slate-200 bg-white overflow-hidden sticky top-6 shadow-xs"
        >
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Unscheduled</h2>
              <p className="text-xs text-slate-500">Cancelled & no-show slots</p>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
              {unscheduledSlots.length}
            </span>
          </div>
          {renderUnscheduledList()}
        </aside>
      </div>

      {/* Mobile Bottom Sheet for Unscheduled */}
      <Drawer
        open={mobileUnscheduledOpen}
        onClose={() => setMobileUnscheduledOpen(false)}
        title="Unscheduled"
        subtitle="Cancelled and no-show slots available to backfill"
      >
        <div className="-mx-5 -my-5">{renderUnscheduledList()}</div>
      </Drawer>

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
      >
        {selectedApt && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <StatusPill status={selectedApt.status} />
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {formatCurrency(selectedApt.priceCents)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm border-y border-slate-200 py-4">
              <div>
                <dt className="text-xs text-slate-500">Service</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selectedApt.serviceName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Provider</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selectedApt.providerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone</dt>
                <dd className="font-mono text-xs text-slate-800 mt-0.5 tabular-nums">
                  {selectedApt.patientPhone}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Duration</dt>
                <dd className="text-slate-800 mt-0.5 tabular-nums">
                  {selectedApt.durationMinutes} min
                </dd>
              </div>
            </dl>

            {selectedApt.depositPaid && selectedApt.paymentMethod && (
              <div className="rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50/80 to-teal-50/50 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PaymentMethodLogo method={selectedApt.paymentMethod} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-950 truncate">
                      Dischub deposit paid
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      {DISCHUB_METHODS[selectedApt.paymentMethod].name}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-900 tabular-nums shrink-0">
                  {formatCurrency(selectedApt.depositAmountCents ?? 0)}
                </span>
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-slate-500">Quick status</p>
              <div className="grid grid-cols-2 gap-2">
                {(['confirmed', 'attended', 'no_show', 'cancelled'] as AppointmentStatus[]).map(
                  (st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={selectedApt.status === st ? 'primary' : 'secondary'}
                      onClick={() => handleQuickStatus(selectedApt, st)}
                    >
                      {st === 'no_show'
                        ? 'No-show'
                        : st.charAt(0).toUpperCase() + st.slice(1)}
                    </Button>
                  )
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const target = selectedApt;
                    setSelectedApt(null);
                    openRescheduleDrawer(target);
                  }}
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Reschedule
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleResendLink(selectedApt)}
                >
                  <Send className="h-3.5 w-3.5" />
                  Resend link
                </Button>
                <Link to={`/c/${selectedApt.confirmToken}`}>
                  <Button size="sm" variant="ghost">
                    Open patient link
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-medium text-slate-500">Activity history</h3>
              {selectedApt.history.length === 0 ? (
                <p className="text-xs text-slate-400">No activity recorded yet.</p>
              ) : (
                <ol className="space-y-3 border-l border-slate-200 pl-4 ml-1">
                  {selectedApt.history.map((entry) => (
                    <li key={entry.id} className="space-y-0.5">
                      <p className="text-xs font-medium text-slate-900">{entry.action}</p>
                      <p className="text-xs text-slate-500">{entry.detail}</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {formatRelativeTimestamp(entry.timestamp)} · {entry.actor}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Reschedule Drawer */}
      <Drawer
        open={Boolean(rescheduleApt)}
        onClose={() => setRescheduleApt(null)}
        title="Reschedule appointment"
        subtitle={
          rescheduleApt
            ? `${rescheduleApt.patientName} · ${rescheduleApt.serviceName}`
            : undefined
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setRescheduleApt(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!chosenSlot}
              loading={savingReschedule}
              onClick={handleConfirmReschedule}
            >
              {chosenSlot ? `Move to ${chosenSlot}` : 'Select a time'}
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-600">Select new date</p>
            <DateStrip
              selectedDate={rescheduleDate}
              onSelectDate={(d) => {
                setRescheduleDate(d);
                setChosenSlot(null);
              }}
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-600">Available times</p>
            <SlotGrid
              slots={rescheduleSlots}
              selectedStartTime={chosenSlot}
              onSelectSlot={(s) => setChosenSlot(s.startTime)}
              loading={loadingSlots}
            />
          </div>
        </div>
      </Drawer>

      {/* Backfill Dialog */}
      <Dialog
        open={Boolean(backfillSource)}
        onClose={() => setBackfillSource(null)}
        title="Backfill open slot"
        description={
          backfillSource
            ? `Assign a patient to ${backfillSource.startTime} – ${backfillSource.endTime} (${backfillSource.serviceName} with ${backfillSource.providerName}).`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setBackfillSource(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={savingBackfill}
              disabled={!backfillPatientId}
              onClick={handleConfirmBackfill}
            >
              Confirm backfill
            </Button>
          </>
        }
      >
        <SelectInput
          label="Select patient"
          value={backfillPatientId}
          onChange={(e) => setBackfillPatientId(e.target.value)}
        >
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.phone})
            </option>
          ))}
        </SelectInput>
      </Dialog>

      {/* New Appointment Drawer */}
      <Drawer
        open={newAptOpen}
        onClose={() => setNewAptOpen(false)}
        title="Schedule new visit"
        subtitle="Add a walk-in or phone booking directly to today's schedule"
      >
        <form onSubmit={handleCreateAppointment} className="space-y-4">
          <SelectInput
            label="Patient"
            value={newAptForm.patientId}
            onChange={(e) => setNewAptForm((f) => ({ ...f, patientId: e.target.value }))}
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.phone})
              </option>
            ))}
          </SelectInput>

          <SelectInput
            label="Service"
            value={newAptForm.serviceId}
            onChange={(e) => {
              const svc = services.find((s) => s.id === e.target.value);
              setNewAptForm((f) => ({
                ...f,
                serviceId: e.target.value,
                providerId: svc?.providerIds[0] ?? f.providerId,
                collectDeposit: Boolean(svc?.requireDeposit),
              }));
            }}
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.durationMinutes}m · {formatCurrency(s.priceCents)})
              </option>
            ))}
          </SelectInput>

          <SelectInput
            label="Clinician"
            value={newAptForm.providerId}
            onChange={(e) => setNewAptForm((f) => ({ ...f, providerId: e.target.value }))}
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.role}
              </option>
            ))}
          </SelectInput>

          <div className="grid grid-cols-2 gap-3">
            <TextInput
              type="date"
              label="Date"
              value={newAptForm.date}
              onChange={(e) => setNewAptForm((f) => ({ ...f, date: e.target.value }))}
            />
            <TextInput
              type="time"
              label="Start time"
              value={newAptForm.startTime}
              onChange={(e) => setNewAptForm((f) => ({ ...f, startTime: e.target.value }))}
            />
          </div>

          {services.find((s) => s.id === newAptForm.serviceId)?.requireDeposit && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <label className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <span>
                  Record Dischub deposit (
                  {formatCurrency(
                    services.find((s) => s.id === newAptForm.serviceId)?.depositAmountCents ?? 0
                  )}
                  )
                </span>
                <input
                  type="checkbox"
                  checked={newAptForm.collectDeposit}
                  onChange={(e) =>
                    setNewAptForm((f) => ({ ...f, collectDeposit: e.target.checked }))
                  }
                  className="h-4 w-4 accent-teal-700 rounded"
                />
              </label>

              {newAptForm.collectDeposit && (
                <div className="grid grid-cols-2 gap-2">
                  {ALL_DISCHUB_METHOD_IDS.map((mId) => (
                    <button
                      key={mId}
                      type="button"
                      aria-pressed={newAptForm.paymentMethod === mId}
                      onClick={() => setNewAptForm((f) => ({ ...f, paymentMethod: mId }))}
                      className={`rounded-xl border p-2 flex items-center gap-2 text-left cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                        newAptForm.paymentMethod === mId
                          ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <PaymentMethodLogo method={mId} size="sm" />
                      <span className="text-[11px] font-semibold text-slate-800 truncate">
                        {DISCHUB_METHODS[mId].name}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {newAptError && (
            <p role="alert" className="text-xs text-red-600 font-medium">
              {newAptError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewAptOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingNewApt}>
              <Plus className="h-4 w-4" />
              Save appointment
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
