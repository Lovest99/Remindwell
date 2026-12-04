import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CalendarPlus, AlertCircle, ArrowRight } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Appointment, Branch } from '../../packages/core/schemas/remindwell';
import { formatCurrency, formatFullDate } from '../../packages/core/utils/format';
import { downloadAppointmentICS } from '../../packages/core/utils/ics';
import {
  Button,
  DISCHUB_METHODS,
  PaymentMethodLogo,
  Skeleton,
  useToast,
} from '../../packages/ui';

export function BookingDonePage() {
  const { branchSlug = 'avondale-main' } = useParams();
  const [searchParams] = useSearchParams();
  const refCode = searchParams.get('ref') ?? '';
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [branch, setBranch] = useState<Branch | null>(null);

  useEffect(() => {
    if (!refCode) {
      setError('Missing booking reference.');
      setLoading(false);
      return;
    }
    let active = true;
    remindwellApi
      .getBookingByRef(refCode)
      .then((res) => {
        if (!active) return;
        setAppointment(res.appointment);
        setBranch(res.branch);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to find booking.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refCode]);

  const handleAddToCalendar = () => {
    if (!appointment || !branch) return;
    downloadAppointmentICS(appointment, branch);
    showToast('Calendar invite (.ics) downloaded', 'success');
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-5">
        <Skeleton className="h-14 w-14 rounded-full mx-auto" />
        <Skeleton className="h-7 w-64 mx-auto" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    );
  }

  if (error || !appointment || !branch) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <AlertCircle className="h-8 w-8 text-red-500 mx-auto" />
        <h1 className="text-lg font-semibold text-slate-900">Booking not found</h1>
        <p className="text-sm text-slate-500">{error}</p>
        <Link to={`/book/${branchSlug}`}>
          <Button variant="brand">Book a new visit</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center space-y-6 shadow-xs animate-modal-in">
      <div className="mx-auto h-16 w-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
        <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          You&apos;re booked for {formatFullDate(appointment.date)} at{' '}
          <span className="font-mono">{appointment.startTime}</span>
        </h1>
        <p className="text-sm text-slate-600">
          {appointment.serviceName} with {appointment.providerName}
        </p>
        <p className="font-mono text-xs text-slate-400">Reference {appointment.refCode}</p>
      </div>

      {appointment.depositPaid && appointment.paymentMethod && (
        <div className="rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50/80 to-teal-50/50 p-3.5 flex items-center justify-between gap-3 text-left">
          <div className="flex items-center gap-2.5 min-w-0">
            <PaymentMethodLogo method={appointment.paymentMethod} size="sm" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-950 truncate">
                Dischub deposit confirmed
              </p>
              <p className="text-[11px] text-emerald-800 truncate">
                Paid via {DISCHUB_METHODS[appointment.paymentMethod].name}
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-900 tabular-nums shrink-0">
            {formatCurrency(appointment.depositAmountCents ?? 0)}
          </span>
        </div>
      )}

      <div className="pt-1">
        <Button variant="brand" size="lg" fullWidth onClick={handleAddToCalendar}>
          <CalendarPlus className="h-5 w-5" />
          Add to calendar
        </Button>
      </div>

      <div className="border-t border-slate-200 pt-5 space-y-2 text-sm text-slate-600">
        <p>We&apos;ll send you a reminder 24 hours before.</p>
        <p className="text-xs text-slate-500">
          Need to change? Open the link we just sent you.
        </p>
        <div className="pt-2">
          <Link
            to={`/c/${appointment.confirmToken}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 min-h-[36px]"
          >
            Open your appointment link
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
