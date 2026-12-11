import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { ConfirmTokenPayload } from '../../packages/core/schemas/remindwell';
import { formatFullDate, formatLongDate } from '../../packages/core/utils/format';
import {
  Button,
  buttonClasses,
  CardSkeleton,
  Dialog,
  FlatCheck,
  StatusPill,
} from '../../packages/ui';
import { PublicLinkShell } from '../../shells/PublicLinkShell';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function PatientConfirmPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const [payload, setPayload] = useState<ConfirmTokenPayload | null>(null);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  usePageMeta({
    title: payload
      ? `Confirm your visit — ${payload.branch.name}`
      : 'Confirm your appointment — Remindwell',
    description: 'Confirm, reschedule, or cancel your clinic appointment in one tap.',
    canonicalPath: `/c/${token}`,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setExpired(false);
    remindwellApi
      .verifyConfirmToken(token)
      .then((res) => {
        if (active) setPayload(res);
      })
      .catch(() => {
        if (active) setExpired(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      const updated = await remindwellApi.postPublicConfirm(token);
      navigate(`/c/${token}/done?action=confirmed`, {
        state: { appointment: updated, branch: payload?.branch },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async (date: string, startTime: string) => {
    setBusy(true);
    try {
      const updated = await remindwellApi.postPublicReschedule(token, {
        date,
        startTime,
      });
      navigate(`/c/${token}/done?action=rescheduled`, {
        state: { appointment: updated, branch: payload?.branch },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const updated = await remindwellApi.postPublicCancel(token);
      setCancelOpen(false);
      navigate(`/c/${token}/done?action=cancelled`, {
        state: { appointment: updated, branch: payload?.branch },
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLinkShell branch={payload?.branch ?? null}>
      {loading ? (
        <CardSkeleton count={1} />
      ) : expired || !payload ? (
        <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-7 text-center space-y-4 rw-elev">
          <p className="font-mono text-[12px] uppercase tracking-wider text-[#5A6C68]">
            Link expired
          </p>
          <h1 className="font-display text-[26px] font-semibold text-[#0B1F1C]">
            This appointment link is no longer active.
          </h1>
          <p className="text-[15px] text-[#465B56]">
            Confirmation links expire after the visit passes or if the slot was replaced.
          </p>
          <div className="pt-2">
            <Link
              to="/book/avondale-main"
              className={buttonClasses({ variant: 'primary', size: 'lg', tone: 'light' })}
            >
              Book again
            </Link>
          </div>
        </div>
      ) : (
        <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 sm:p-7 space-y-5 rw-elev">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[12px] text-[#5A6C68]">
              Ref {payload.appointment.refCode}
            </span>
            <StatusPill status={payload.appointment.status} />
          </div>

          <div>
            <h1 className="font-display text-[28px] font-semibold leading-tight text-[#0B1F1C]">
              Hi {payload.appointment.patientName.split(' ')[0]}, can you still make it?
            </h1>
            <p className="mt-2 text-[15px] text-[#465B56]">
              {payload.appointment.serviceName} with {payload.appointment.providerName}
            </p>
          </div>

          <div className="rounded-[10px] border border-[#E4DDD0] bg-[#FAF7F2] p-4">
            <div className="font-mono tabular-nums text-[16px] font-semibold text-[#0B1F1C]">
              {formatFullDate(payload.appointment.date)}
            </div>
            <div className="font-mono tabular-nums text-[15px] text-[#0F766E] font-semibold mt-0.5">
              {payload.appointment.startTime} – {payload.appointment.endTime}
            </div>
            <div className="text-[13px] text-[#5A6C68] mt-1">
              {payload.branch.name} · {payload.branch.address}
            </div>
          </div>

          <div className="space-y-2.5">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              tone="light"
              loading={busy}
              onClick={() => void handleConfirm()}
            >
              <FlatCheck size={16} strokeWidth={2.8} />
              Yes, I’m coming
            </Button>

            <Button
              variant="secondary"
              size="lg"
              fullWidth
              tone="light"
              disabled={busy}
              onClick={() => setShowAlternatives((s) => !s)}
            >
              I need to reschedule
            </Button>
          </div>

          {showAlternatives && (
            <div className="rounded-[10px] border border-[#E4DDD0] bg-[#FAF7F2] p-4 space-y-2.5">
              <p className="text-[13px] font-semibold text-[#0B1F1C]">
                Pick a new time (updates immediately)
              </p>
              {payload.alternativeSlots.length === 0 ? (
                <p className="text-[13px] text-[#465B56]">
                  No open slots in the next five days. Please call {payload.branch.phone}.
                </p>
              ) : (
                <div className="space-y-2">
                  {payload.alternativeSlots.slice(0, 3).map((slot) => (
                    <button
                      key={`${slot.date}-${slot.startTime}`}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReschedule(slot.date, slot.startTime)}
                      className="rw-press w-full min-h-[48px] rounded-[8px] border border-[#E4DDD0] bg-[#FFFFFF] hover:border-[#0F766E] px-4 py-2.5 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="font-mono tabular-nums text-[14px] font-semibold text-[#0B1F1C]">
                        {formatLongDate(slot.date)} · {slot.startTime}
                      </span>
                      <span className="text-[13px] font-medium text-[#0F766E]">
                        Choose
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="text-[13px] text-[#5A6C68] hover:text-[#B91C1C] underline underline-offset-4 cursor-pointer"
            >
              Cancel this appointment
            </button>
          </div>
        </div>
      )}

      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel this appointment?"
        description="Your slot will be released for another patient waiting for an earlier visit."
        confirmLabel="Yes, cancel visit"
        confirmVariant="danger"
        loading={busy}
        onConfirm={() => void handleCancel()}
      />
    </PublicLinkShell>
  );
}
