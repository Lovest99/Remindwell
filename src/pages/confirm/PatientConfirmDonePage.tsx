import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Appointment, Branch } from '../../packages/core/schemas/remindwell';
import { formatFullDate } from '../../packages/core/utils/format';
import { downloadAppointmentICS } from '../../packages/core/utils/ics';
import { Button, buttonClasses, CardSkeleton, FlatCheck } from '../../packages/ui';
import { PublicLinkShell } from '../../shells/PublicLinkShell';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function PatientConfirmDonePage() {
  const { token = '' } = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navState = location.state as { appointment?: Appointment; branch?: Branch } | null;

  const action = searchParams.get('action') ?? 'confirmed';
  const [loading, setLoading] = useState(!navState?.appointment);
  const [appointment, setAppointment] = useState<Appointment | null>(
    navState?.appointment ?? null
  );
  const [branch, setBranch] = useState<Branch | null>(navState?.branch ?? null);

  usePageMeta({
    title:
      action === 'cancelled'
        ? 'Appointment cancelled — Remindwell'
        : action === 'rescheduled'
        ? 'Appointment rescheduled — Remindwell'
        : 'Appointment confirmed — Remindwell',
    description: 'Your response has been saved with the clinic.',
    canonicalPath: `/c/${token}/done`,
  });

  useEffect(() => {
    if (appointment && branch) return;
    let active = true;
    remindwellApi
      .verifyConfirmToken(token)
      .then((res) => {
        if (!active) return;
        setAppointment(res.appointment);
        setBranch(res.branch);
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, appointment, branch]);

  const isCancelled = action === 'cancelled' || appointment?.status === 'cancelled';
  const isRescheduled = action === 'rescheduled' || appointment?.status === 'rescheduled';

  return (
    <PublicLinkShell branch={branch}>
      {loading ? (
        <CardSkeleton count={1} />
      ) : !appointment || !branch ? (
        <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-7 text-center space-y-4 rw-elev">
          <h1 className="font-display text-[26px] font-semibold">Response saved.</h1>
          <Link
            to="/book/avondale-main"
            className={buttonClasses({ variant: 'primary', size: 'md', tone: 'light' })}
          >
            Book another visit
          </Link>
        </div>
      ) : (
        <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 sm:p-7 space-y-5 rw-elev">
          <div className="flex items-start gap-3.5">
            <span
              className={`w-11 h-11 rounded-[10px] inline-flex items-center justify-center shrink-0 ${
                isCancelled
                  ? 'bg-[#EFEAE0] text-[#0B1F1C]'
                  : 'bg-[#D1FAE5] text-[#065F46]'
              }`}
            >
              <FlatCheck size={22} strokeWidth={2.8} />
            </span>
            <div>
              <p className="font-mono text-[12px] text-[#0F766E] font-semibold">
                Ref {appointment.refCode}
              </p>
              <h1 className="font-display text-[28px] font-semibold leading-tight text-[#0B1F1C]">
                {isCancelled
                  ? 'Your visit is cancelled.'
                  : isRescheduled
                  ? 'Your new time is set.'
                  : 'Thank you — you’re confirmed.'}
              </h1>
            </div>
          </div>

          <div className="rounded-[10px] border border-[#E4DDD0] bg-[#FAF7F2] p-4 space-y-1">
            <div className="font-mono tabular-nums text-[15px] font-semibold text-[#0B1F1C]">
              {formatFullDate(appointment.date)} · {appointment.startTime}
            </div>
            <div className="text-[14px] text-[#465B56]">
              {appointment.serviceName} · {appointment.providerName}
            </div>
            <div className="text-[13px] text-[#5A6C68]">
              {branch.name}, {branch.address}
            </div>
          </div>

          {!isCancelled ? (
            <>
              <Button
                variant="primary"
                size="lg"
                fullWidth
                tone="light"
                onClick={() => downloadAppointmentICS(appointment, branch)}
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                Add to calendar (.ics)
              </Button>
              <p className="rounded-[8px] border border-[#E4DDD0] bg-[#F2EDE3]/60 px-3.5 py-2.5 text-[13px] text-[#465B56]">
                We’ll remind you 24 hours before. Reply to that message to change it.
              </p>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-[14px] text-[#465B56]">
                Your slot has been released for another patient. You can book a new time whenever you’re ready.
              </p>
              <Link
                to={`/book/${branch.slug}`}
                className={buttonClasses({
                  variant: 'primary',
                  size: 'lg',
                  fullWidth: true,
                  tone: 'light',
                })}
              >
                Book a new visit
              </Link>
            </div>
          )}
        </div>
      )}
    </PublicLinkShell>
  );
}
