import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Lock, CheckCircle2, Smartphone } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import {
  PublicBookingFormSchema,
  type DischubConfig,
  type DischubPaymentMethod,
} from '../../packages/core/schemas/remindwell';
import { formatCurrency } from '../../packages/core/utils/format';
import {
  ALL_DISCHUB_METHOD_IDS,
  BookingSummaryCard,
  Button,
  Dialog,
  DISCHUB_METHODS,
  DischubLogo,
  PaymentMethodLogo,
  Skeleton,
  TextInput,
  useBookingWizard,
  useToast,
} from '../../packages/ui';

export function BookingConfirmPage() {
  const { branchSlug = 'avondale-main' } = useParams();
  const navigate = useNavigate();
  const { draft, updateDraft, clearDraft } = useBookingWizard();
  const { showToast } = useToast();

  const [errors, setErrors] = useState<{ name?: string; phone?: string; email?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Dischub local payment gateway state
  const [dischubConfig, setDischubConfig] = useState<DischubConfig | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<DischubPaymentMethod>('ecocash');
  const [payerAccount, setPayerAccount] = useState('');
  const [dischubModalOpen, setDischubModalOpen] = useState(false);
  const [authorizingDischub, setAuthorizingDischub] = useState(false);

  useEffect(() => {
    let active = true;
    remindwellApi
      .getPublicBranchServices(branchSlug)
      .then((res) => {
        if (!active) return;
        setDischubConfig(res.dischubConfig);
        if (res.dischubConfig.enabledMethods.length > 0) {
          setSelectedMethod(res.dischubConfig.enabledMethods[0]);
        }
      })
      .catch(() => {
        // fallback handled gracefully
      });
    return () => {
      active = false;
    };
  }, [branchSlug]);

  if (!draft.serviceId || !draft.date || !draft.startTime) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <h1 className="text-lg font-semibold text-slate-900">Your slot selection expired</h1>
        <p className="text-sm text-slate-500">
          Please pick a service and time slot to complete your booking.
        </p>
        <Link to={`/book/${branchSlug}`}>
          <Button variant="brand">Choose a service</Button>
        </Link>
      </div>
    );
  }

  const enabledMethods =
    dischubConfig?.enabledMethods.length ? dischubConfig.enabledMethods : ALL_DISCHUB_METHOD_IDS;
  const needsDeposit =
    draft.requireDeposit && draft.depositAmountCents > 0 && (dischubConfig?.enabled ?? true);
  const selectedMethodMeta = DISCHUB_METHODS[selectedMethod];

  const finalizeBooking = async (withPayment: boolean) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await remindwellApi.postPublicBook({
        branchSlug: draft.branchSlug || branchSlug,
        serviceId: draft.serviceId,
        providerId: draft.providerId || 'any',
        date: draft.date,
        startTime: draft.startTime,
        patientName: draft.patientName.trim(),
        patientPhone: draft.patientPhone.trim(),
        patientEmail: draft.patientEmail.trim() || undefined,
        paymentMethod: withPayment ? selectedMethod : undefined,
        payerAccount: withPayment ? payerAccount.trim() || draft.patientPhone.trim() : undefined,
      });

      clearDraft();
      navigate(`/book/${branchSlug}/done?ref=${encodeURIComponent(response.refCode)}`, {
        replace: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete booking. Please retry.';
      setSubmitError(msg);
      showToast(msg, 'error');
      setSubmitting(false);
      setAuthorizingDischub(false);
      setDischubModalOpen(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsed = PublicBookingFormSchema.safeParse({
      name: draft.patientName,
      phone: draft.patientPhone,
      email: draft.patientEmail,
    });

    if (!parsed.success) {
      const nextErrs: { name?: string; phone?: string; email?: string } = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as 'name' | 'phone' | 'email';
        nextErrs[field] = issue.message;
      }
      setErrors(nextErrs);
      return;
    }

    setErrors({});
    if (needsDeposit) {
      if (!payerAccount.trim() && selectedMethodMeta.category === 'mobile_money') {
        setPayerAccount(parsed.data.phone);
      }
      setDischubModalOpen(true);
      return;
    }

    await finalizeBooking(false);
  };

  const handleApproveDischub = async () => {
    setAuthorizingDischub(true);
    setTimeout(() => {
      finalizeBooking(true);
    }, 550);
  };

  if (submitting && !dischubModalOpen) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 shadow-xs">
        <div className="space-y-1.5">
          <p className="text-base font-semibold text-slate-900">Booking…</p>
          <p className="text-xs text-slate-500">
            Securing your {draft.startTime} slot with {draft.providerName}.
          </p>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-10 w-3/4 rounded-xl" />
          <Skeleton className="h-10 w-1/2 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Link
          to={`/book/${branchSlug}/${draft.serviceSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 min-h-[36px]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change time
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Review & confirm</h1>
      </div>

      {/* Summary card */}
      <BookingSummaryCard
        serviceName={draft.serviceName}
        durationMinutes={draft.durationMinutes}
        priceCents={draft.priceCents}
        providerName={draft.providerName}
        date={draft.date}
        startTime={draft.startTime}
        branchName={draft.branchName}
        branchAddress={draft.branchAddress}
      />

      {/* Patient details + Dischub local payment form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-xs"
      >
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Your details</h2>

          <TextInput
            label="Full name"
            name="patientName"
            autoComplete="name"
            required
            placeholder="e.g. Chipo Marufu"
            value={draft.patientName}
            onChange={(e) => {
              updateDraft({ patientName: e.target.value });
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={errors.name}
          />

          <TextInput
            label="Mobile number"
            name="patientPhone"
            type="tel"
            autoComplete="tel"
            required
            placeholder="+263 77 123 4567"
            hint="Used for WhatsApp / SMS appointment reminders"
            value={draft.patientPhone}
            onChange={(e) => {
              updateDraft({ patientPhone: e.target.value });
              if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
            }}
            error={errors.phone}
          />

          <TextInput
            label="Email address (optional)"
            name="patientEmail"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={draft.patientEmail}
            onChange={(e) => {
              updateDraft({ patientEmail: e.target.value });
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            error={errors.email}
          />
        </div>

        {/* Dischub Local Payment Method Selector if deposit required */}
        {needsDeposit && (
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="rounded-xl bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white p-3.5 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <DischubLogo dark compact />
                <p className="text-[11px] text-slate-300">
                  A deposit of{' '}
                  <strong className="text-white font-mono">
                    {formatCurrency(draft.depositAmountCents)}
                  </strong>{' '}
                  secures your slot immediately.
                </p>
              </div>
              <span className="font-mono text-base font-bold text-teal-300 tabular-nums shrink-0">
                {formatCurrency(draft.depositAmountCents)}
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Choose your local payment method
              </p>
              <div className="grid grid-cols-2 gap-2">
                {enabledMethods.map((mId) => {
                  const active = selectedMethod === mId;
                  const meta = DISCHUB_METHODS[mId];
                  return (
                    <button
                      key={mId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedMethod(mId)}
                      className={`min-h-[54px] rounded-xl border p-2.5 flex items-center gap-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                        active
                          ? 'border-teal-600 bg-gradient-to-r from-teal-50/80 to-emerald-50/40 ring-2 ring-teal-600/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <PaymentMethodLogo method={mId} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">{meta.name}</p>
                        <p className="text-[10px] text-slate-500 truncate">{meta.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <TextInput
              label={
                selectedMethodMeta.category === 'mobile_money'
                  ? `${selectedMethodMeta.name} wallet number`
                  : `${selectedMethodMeta.name} card / ZIPIT reference`
              }
              placeholder={
                selectedMethodMeta.category === 'mobile_money'
                  ? draft.patientPhone || 'e.g. 077 241 8810'
                  : 'e.g. 4821 (last 4 digits)'
              }
              value={payerAccount}
              onChange={(e) => setPayerAccount(e.target.value)}
            />
          </div>
        )}

        {submitError && (
          <p
            role="alert"
            className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-3"
          >
            {submitError}
          </p>
        )}

        <div className="pt-1 space-y-2.5">
          <Button type="submit" variant="brand" size="lg" fullWidth>
            {needsDeposit
              ? `Pay ${formatCurrency(draft.depositAmountCents)} via ${selectedMethodMeta.name}`
              : 'Confirm booking'}
          </Button>
          {needsDeposit && (
            <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5">
              <Lock className="h-3 w-3" />
              <span>Encrypted local checkout powered by Dischub</span>
            </p>
          )}
        </div>
      </form>

      {/* Dischub Instant Payment Authorization Dialog */}
      <Dialog
        open={dischubModalOpen}
        onClose={() => !authorizingDischub && setDischubModalOpen(false)}
        title="Complete Dischub deposit"
        description={`Authorize ${formatCurrency(draft.depositAmountCents)} to confirm ${draft.serviceName} at ${draft.startTime}.`}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={authorizingDischub}
              onClick={() => setDischubModalOpen(false)}
            >
              Back
            </Button>
            <Button
              variant="brand"
              loading={authorizingDischub}
              onClick={handleApproveDischub}
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve {formatCurrency(draft.depositAmountCents)}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PaymentMethodLogo method={selectedMethod} size="md" />
                <div>
                  <p className="text-sm font-bold text-slate-900">{selectedMethodMeta.name}</p>
                  <p className="text-xs font-mono text-slate-500">
                    {payerAccount || draft.patientPhone}
                  </p>
                </div>
              </div>
              <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatCurrency(draft.depositAmountCents)}
              </span>
            </div>

            <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 p-3 flex items-start gap-2.5 text-xs text-teal-950">
              {selectedMethodMeta.category === 'mobile_money' ? (
                <Smartphone className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
              )}
              <p className="leading-relaxed">
                {selectedMethodMeta.category === 'mobile_money'
                  ? `Dischub will send an instant ${selectedMethodMeta.name} USSD PIN prompt to ${payerAccount || draft.patientPhone}. Tap Approve once confirmed.`
                  : `Dischub verifies your ${selectedMethodMeta.name} payment via encrypted 3D-Secure / ZIPIT settlement and immediately confirms your appointment.`}
              </p>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
