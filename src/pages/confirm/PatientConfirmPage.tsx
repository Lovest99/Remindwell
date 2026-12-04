import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  CalendarPlus,
  CalendarClock,
  MapPin,
  User,
  AlertCircle,
  ArrowRight,
  XCircle,
  Phone,
} from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type {
  AlternativeSlot,
  Appointment,
  Branch,
} from '../../packages/core/schemas/remindwell';
import { formatCurrency, formatFullDate, formatLongDate } from '../../packages/core/utils/format';
import { downloadAppointmentICS } from '../../packages/core/utils/ics';
import {
  Button,
  Dialog,
  DISCHUB_METHODS,
  PaymentMethodLogo,
  Skeleton,
  useToast,
} from '../../packages/ui';

type OutcomeState = 'idle' | 'confirmed' | 'rescheduled' | 'cancelled';

export function PatientConfirmPage() {
  const { token = '' } = useParams();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [alternativeSlots, setAlternativeSlots] = useState<AlternativeSlot[]>([]);

  const [outcome, setOutcome] = useState<OutcomeState>('idle');
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadToken = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = await remindwellApi.verifyConfirmToken(token);
      setBranch(payload.branch);
      setAppointment(payload.appointment);
      setAlternativeSlots(payload.alternativeSlots);
      document.documentElement.style.setProperty('--brand-primary', payload.branch.brandColor);
      if (payload.appointment.status === 'cancelled') {
        setOutcome('cancelled');
      } else {
        setOutcome('idle');
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'This confirmation link is invalid or has expired.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadToken();
  }, [loadToken]);

  const handleConfirmComing = async () => {
    setSubmitting(true);
    try {
      const updated = await remindwellApi.postPublicConfirm(token);
      setAppointment(updated);
      setOutcome('confirmed');
    } catch {
      showToast('Could not confirm appointment. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectAlternative = async (slot: AlternativeSlot) => {
    setSubmitting(true);
    try {
      const updated = await remindwellApi.postPublicReschedule(token, {
        date: slot.date,
        startTime: slot.startTime,
      });
      setAppointment(updated);
      setShowAlternatives(false);
      setOutcome('rescheduled');
    } catch {
      showToast('Unable to move appointment to that time.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    setSubmitting(true);
    try {
      const updated = await remindwellApi.postPublicCancel(token);
      setAppointment(updated);
      setCancelDialogOpen(false);
      setOutcome('cancelled');
    } catch {
      showToast('Unable to cancel appointment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddToCalendar = () => {
    if (!appointment || !branch) return;
    downloadAppointmentICS(appointment, branch);
    showToast('Calendar invite downloaded', 'success');
  };

  const clinicInitials = branch
    ? branch.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : 'RW';

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-2xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-5 w-44" />
          </div>
        </div>
        <Skeleton className="h-60 w-full rounded-2xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !appointment || !branch) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4 shadow-xs">
        <AlertCircle className="h-9 w-9 text-red-500 mx-auto" />
        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-slate-900">Link unavailable</h1>
          <p className="text-sm text-slate-500">{error}</p>
        </div>
        <div className="flex flex-col sm:flex-row justify-center gap-2 pt-2">
          <Button variant="secondary" onClick={loadToken}>
            Try again
          </Button>
          <Link to="/book/avondale-main">
            <Button variant="brand">Book a new appointment</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header: clinic logo + "Your appointment" */}
      <header className="flex items-center gap-3.5">
        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-teal-700 via-teal-900 to-slate-900 text-white flex items-center justify-center text-sm font-bold shrink-0 shadow-xs">
          {clinicInitials}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 truncate">{branch.name}</p>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Your appointment
          </h1>
        </div>
      </header>

      {/* Success State: CONFIRMED */}
      {outcome === 'confirmed' && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 text-center space-y-5 shadow-xs animate-modal-in"
        >
          <div className="mx-auto h-16 w-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900">
              See you on {formatFullDate(appointment.date)}
            </h2>
            <p className="text-sm text-slate-600">
              {appointment.serviceName} with {appointment.providerName} at{' '}
              <span className="font-mono font-semibold text-slate-900">
                {appointment.startTime}
              </span>
            </p>
            <p className="text-xs text-slate-500">{branch.address}</p>
          </div>
          <Button variant="brand" size="lg" fullWidth onClick={handleAddToCalendar}>
            <CalendarPlus className="h-5 w-5" />
            Add to calendar
          </Button>
        </div>
      )}

      {/* Success State: RESCHEDULED */}
      {outcome === 'rescheduled' && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-amber-200 bg-white p-6 sm:p-8 text-center space-y-5 shadow-xs animate-modal-in"
        >
          <div className="mx-auto h-16 w-16 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <CalendarClock className="h-9 w-9" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-amber-800">Appointment rescheduled</p>
            <h2 className="text-xl font-bold text-slate-900">
              New time: {formatLongDate(appointment.date)} at{' '}
              <span className="font-mono">{appointment.startTime}</span>
            </h2>
            <p className="text-sm text-slate-600">
              {appointment.serviceName} with {appointment.providerName}
            </p>
            <p className="text-xs text-slate-500">{branch.address}</p>
          </div>
          <Button variant="brand" size="lg" fullWidth onClick={handleAddToCalendar}>
            <CalendarPlus className="h-5 w-5" />
            Add to calendar
          </Button>
        </div>
      )}

      {/* Success State: CANCELLED */}
      {outcome === 'cancelled' && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center space-y-5 shadow-xs animate-modal-in"
        >
          <div className="mx-auto h-16 w-16 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <XCircle className="h-9 w-9" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900">Cancelled.</h2>
            <p className="text-sm text-slate-500">
              Your {appointment.serviceName} appointment has been released.
            </p>
          </div>
          <Link to={`/book/${branch.slug}`} className="block">
            <Button variant="brand" size="lg" fullWidth>
              Book again
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      )}

      {/* Default Actionable View */}
      {outcome === 'idle' && (
        <>
          {/* Appointment card with high-contrast sunlight-readable dark-teal gradient hero */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white px-5 sm:px-6 py-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-teal-200/90">{formatFullDate(appointment.date)}</p>
                <p className="font-mono text-2xl sm:text-3xl font-bold tracking-tight tabular-nums mt-0.5">
                  {appointment.startTime}
                  <span className="text-sm font-normal text-slate-300 ml-1.5">
                    – {appointment.endTime}
                  </span>
                </p>
              </div>
              <span className="font-mono text-xs text-teal-200/80 shrink-0">
                {appointment.refCode}
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="pb-3.5 border-b border-slate-100">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900">
                  {appointment.serviceName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">For {appointment.patientName}</p>
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex items-center gap-3 text-slate-700">
                  <User className="h-4 w-4 text-slate-400 shrink-0" />
                  <dt className="sr-only">Provider</dt>
                  <dd className="font-medium text-slate-900">{appointment.providerName}</dd>
                </div>
                <div className="flex items-start gap-3 text-slate-700">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                  <dt className="sr-only">Address</dt>
                  <dd>
                    <span className="font-medium text-slate-900">{branch.name}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">{branch.address}</span>
                  </dd>
                </div>
              </dl>

              {appointment.depositPaid && appointment.paymentMethod && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PaymentMethodLogo method={appointment.paymentMethod} size="sm" />
                    <span className="text-xs font-semibold text-emerald-950 truncate">
                      {DISCHUB_METHODS[appointment.paymentMethod].name} deposit paid
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-emerald-900 tabular-nums shrink-0">
                    {formatCurrency(appointment.depositAmountCents ?? 0)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Two large buttons (stacked mobile) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              variant="brand"
              size="lg"
              fullWidth
              loading={submitting && !showAlternatives}
              onClick={handleConfirmComing}
            >
              Yes, I&apos;m coming
            </Button>
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onClick={() => setShowAlternatives((s) => !s)}
            >
              {showAlternatives ? 'Keep current time' : 'I need to reschedule'}
            </Button>
          </div>

          {/* 3 alternative slots revealed inline */}
          {showAlternatives && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs animate-modal-in">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Pick a new time</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tap one of the next available slots with {appointment.providerName}:
                </p>
              </div>
              {alternativeSlots.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No quick alternatives open right now. Please cancel and pick a custom date.
                </p>
              ) : (
                <div className="space-y-2">
                  {alternativeSlots.map((slot) => (
                    <button
                      key={`${slot.date}-${slot.startTime}`}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSelectAlternative(slot)}
                      className="w-full min-h-[56px] px-4 py-3 rounded-xl border border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50 active:scale-[0.99] transition-all flex items-center justify-between gap-3 text-left cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {formatLongDate(slot.date)}
                        </p>
                        <p className="text-xs text-slate-500">{slot.providerName}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {slot.startTime}
                        </span>
                        <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Bottom text link: Cancel appointment + Clinic phone */}
          <div className="pt-2 text-center space-y-3">
            <button
              type="button"
              onClick={() => setCancelDialogOpen(true)}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-slate-500 hover:text-red-700 underline underline-offset-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              Cancel appointment
            </button>
            <p className="text-xs text-slate-400 inline-flex items-center justify-center gap-1.5">
              <Phone className="h-3 w-3" aria-hidden="true" />
              <span>
                Questions? Call{' '}
                <a
                  href={`tel:${branch.phone.replace(/\s+/g, '')}`}
                  className="text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline"
                >
                  {branch.phone}
                </a>
              </span>
            </p>
          </div>
        </>
      )}

      {/* Cancel confirmation dialog */}
      <Dialog
        open={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        title="Cancel this appointment?"
        description={`This will cancel your ${appointment.serviceName} on ${formatLongDate(
          appointment.date
        )} at ${appointment.startTime} and release the slot.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelDialogOpen(false)}>
              Keep appointment
            </Button>
            <Button variant="danger" loading={submitting} onClick={handleConfirmCancel}>
              Yes, cancel
            </Button>
          </>
        }
      />
    </div>
  );
}
