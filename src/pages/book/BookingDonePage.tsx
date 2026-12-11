import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Appointment, Branch } from '../../packages/core/schemas/remindwell';
import { formatCurrency, formatFullDate } from '../../packages/core/utils/format';
import { downloadAppointmentICS } from '../../packages/core/utils/ics';
import { Button, buttonClasses, CardSkeleton, FlatCheck } from '../../packages/ui';
import { BookingShell } from '../../shells/BookingShell';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function BookingDonePage() {
  const { branchSlug = 'avondale-main' } = useParams();
  const [searchParams] = useSearchParams();
  const ref = searchParams.get('ref') ?? '';

  const [loading, setLoading] = useState(true);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [branch, setBranch] = useState<Branch | null>(null);

  usePageMeta({
    title: 'Booking confirmed — Remindwell',
    description: 'Your clinic appointment is booked. Add it to your calendar or manage it anytime.',
    canonicalPath: `/book/${branchSlug}/done`,
  });

  useEffect(() => {
    let active = true;
    if (!ref) {
      setLoading(false);
      return;
    }
    remindwellApi
      .getBookingByRef(ref)
      .then((res) => {
        if (!active) return;
        setAppointment(res.appointment);
        setBranch(res.branch);
      })
      .catch(() => {
        // leave null
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ref]);

  return (
    <BookingShell branch={branch}>
      {loading ? (
        <CardSkeleton count={1} />
      ) : !appointment || !branch ? (
        <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-7 text-center space-y-4 rw-elev">
          <h1 className="font-display text-[26px] font-semibold">
            Booking reference not found.
          </h1>
          <Link
            to={`/book/${branchSlug}`}
            className={buttonClasses({ variant: 'primary', size: 'md', tone: 'light' })}
          >
            Book a new appointment
          </Link>
        </div>
      ) : (
        <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 sm:p-7 space-y-5 rw-elev">
          <div className="flex items-start gap-3.5">
            <span className="w-11 h-11 rounded-[10px] bg-[#D1FAE5] text-[#065F46] inline-flex items-center justify-center shrink-0">
              <FlatCheck size={22} strokeWidth={2.8} />
            </span>
            <div>
              <p className="font-mono text-[12px] text-[#0F766E] font-semibold">
                Ref {appointment.refCode}
              </p>
              <h1 className="font-display text-[28px] font-semibold leading-tight text-[#0B1F1C]">
                You’re booked.
              </h1>
            </div>
          </div>

          <dl className="rounded-[10px] border border-[#E4DDD0] bg-[#FAF7F2] p-4 space-y-2.5 text-[14px]">
            <div className="flex justify-between gap-3">
              <dt className="text-[#5A6C68]">Date & time</dt>
              <dd className="font-mono tabular-nums font-semibold text-[#0B1F1C] text-right">
                {formatFullDate(appointment.date)} · {appointment.startTime}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#5A6C68]">Service</dt>
              <dd className="font-medium text-[#0B1F1C] text-right">
                {appointment.serviceName}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#5A6C68]">Clinician</dt>
              <dd className="font-medium text-[#0B1F1C] text-right">
                {appointment.providerName}
              </dd>
            </div>
            {appointment.depositPaid && appointment.depositAmountCents ? (
              <div className="flex justify-between gap-3">
                <dt className="text-[#5A6C68]">Deposit paid</dt>
                <dd className="font-mono tabular-nums font-semibold text-[#0F766E] text-right">
                  {formatCurrency(appointment.depositAmountCents)}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Button
              variant="primary"
              size="lg"
              tone="light"
              fullWidth
              onClick={() => downloadAppointmentICS(appointment, branch)}
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              Add to calendar (.ics)
            </Button>
            <Link
              to={`/c/${appointment.confirmToken}`}
              className={buttonClasses({
                variant: 'secondary',
                size: 'lg',
                fullWidth: true,
                tone: 'light',
              })}
            >
              Manage visit
            </Link>
          </div>

          <p className="rounded-[8px] border border-[#E4DDD0] bg-[#F2EDE3]/60 px-3.5 py-2.5 text-[13px] text-[#465B56]">
            We’ll remind you 24 hours before. Reply to that message to change it.
          </p>
        </div>
      )}
    </BookingShell>
  );
}
