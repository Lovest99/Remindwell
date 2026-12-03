import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, CreditCard } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import {
  PublicBookingFormSchema,
  type PublicBookingResponse,
} from '../../packages/core/schemas/remindwell';
import { formatCurrency } from '../../packages/core/utils/format';
import {
  BookingSummaryCard,
  Button,
  Dialog,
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
  const [paynowResponse, setPaynowResponse] = useState<PublicBookingResponse | null>(null);
  const [completingPaynow, setCompletingPaynow] = useState(false);

  if (!draft.serviceId || !draft.date || !draft.startTime) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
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
    setSubmitting(true);
    try {
      const response = await remindwellApi.postPublicBook({
        branchSlug: draft.branchSlug || branchSlug,
        serviceId: draft.serviceId,
        providerId: draft.providerId || 'any',
        date: draft.date,
        startTime: draft.startTime,
        patientName: parsed.data.name,
        patientPhone: parsed.data.phone,
        patientEmail: parsed.data.email || undefined,
      });

      if (response.requiresDeposit && response.paynowRedirectUrl) {
        setPaynowResponse(response);
        setSubmitting(false);
        return;
      }

      clearDraft();
      navigate(`/book/${branchSlug}/done?ref=${encodeURIComponent(response.refCode)}`, {
        replace: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete booking. Please retry.';
      setSubmitError(msg);
      showToast(msg, 'error');
      setSubmitting(false);
    }
  };

  const handleCompletePaynow = () => {
    if (!paynowResponse) return;
    setCompletingPaynow(true);
    setTimeout(() => {
      clearDraft();
      navigate(`/book/${branchSlug}/done?ref=${encodeURIComponent(paynowResponse.refCode)}`, {
        replace: true,
      });
    }, 450);
  };

  if (submitting) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="space-y-1.5">
          <p className="text-base font-semibold text-slate-900">Booking…</p>
          <p className="text-xs text-slate-500">
            Securing your {draft.startTime} slot with {draft.providerName}.
          </p>
        </div>
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-10 w-3/4 rounded-lg" />
          <Skeleton className="h-10 w-1/2 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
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

      {/* Deposit note if required */}
      {draft.requireDeposit && draft.depositAmountCents > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-950 leading-relaxed">
            A deposit of{' '}
            <strong className="font-mono font-semibold">
              {formatCurrency(draft.depositAmountCents)}
            </strong>{' '}
            is required to secure this booking. You will be directed to Paynow after confirming your
            details.
          </p>
        </div>
      )}

      {/* Patient details form (persisted in sessionStorage across slow-3G reloads) */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-xs"
      >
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

        {submitError && (
          <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
            {submitError}
          </p>
        )}

        <div className="pt-2">
          <Button type="submit" variant="brand" size="lg" fullWidth>
            {draft.requireDeposit && draft.depositAmountCents > 0
              ? `Continue to Paynow (${formatCurrency(draft.depositAmountCents)} deposit)`
              : 'Confirm booking'}
          </Button>
        </div>
      </form>

      {/* Paynow Deposit Redirect Dialog */}
      <Dialog
        open={Boolean(paynowResponse)}
        onClose={() => setPaynowResponse(null)}
        title="Paynow deposit checkout"
        description={`Complete your ${formatCurrency(
          paynowResponse?.depositAmountCents ?? 0
        )} deposit to finalize booking ${paynowResponse?.refCode ?? ''}.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaynowResponse(null)}>
              Back
            </Button>
            <Button
              variant="brand"
              loading={completingPaynow}
              onClick={handleCompletePaynow}
            >
              <CreditCard className="h-4 w-4" />
              Pay {formatCurrency(paynowResponse?.depositAmountCents ?? 0)} via Paynow
            </Button>
          </>
        }
      >
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 text-xs text-slate-600">
          <p className="font-medium text-slate-800">Redirect destination</p>
          <p className="font-mono text-[11px] break-all text-slate-500">
            {paynowResponse?.paynowRedirectUrl}
          </p>
          <p className="pt-1">
            Supports EcoCash, OneMoney, Visa, and Mastercard. Your slot is reserved while you
            complete checkout.
          </p>
        </div>
      </Dialog>
    </div>
  );
}
