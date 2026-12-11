import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import {
  PublicBookingFormSchema,
  type Branch,
  type DischubConfig,
  type DischubPaymentMethod,
  type Provider,
  type Service,
} from '../../packages/core/schemas/remindwell';
import { formatCurrency, formatLongDate } from '../../packages/core/utils/format';
import {
  BookingWizard,
  Button,
  CardSkeleton,
  DISCHUB_METHODS,
  DischubLogo,
  FlatCheck,
  PaymentMethodLogo,
  TextInput,
} from '../../packages/ui';
import { BookingShell } from '../../shells/BookingShell';
import { usePageMeta } from '../../packages/core/utils/seo';

const DRAFT_KEY = 'rw_booking_draft_v1';

export default function BookingConfirmPage() {
  const { branchSlug = 'avondale-main' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const serviceId = searchParams.get('serviceId') ?? '';
  const serviceSlug = searchParams.get('serviceSlug') ?? '';
  const providerId = searchParams.get('providerId') ?? 'any';
  const date = searchParams.get('date') ?? '';
  const time = searchParams.get('time') ?? '';

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [dischub, setDischub] = useState<DischubConfig | null>(null);

  const [name, setName] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}').name || '';
    } catch {
      return '';
    }
  });
  const [phone, setPhone] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}').phone || '';
    } catch {
      return '';
    }
  });
  const [email, setEmail] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}').email || '';
    } catch {
      return '';
    }
  });
  const [method, setMethod] = useState<DischubPaymentMethod>('ecocash');
  const [payerAccount, setPayerAccount] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  usePageMeta({
    title: branch ? `Confirm booking — ${branch.name}` : 'Confirm your booking — Remindwell',
    description: 'Enter your contact details and confirm your clinic appointment.',
    canonicalPath: `/book/${branchSlug}/confirm`,
  });

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, phone, email }));
    } catch {
      // ignore storage errors
    }
  }, [name, phone, email]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    remindwellApi
      .getPublicBranchServices(branchSlug)
      .then((res) => {
        if (!active) return;
        setBranch(res.branch);
        setDischub(res.dischubConfig);
        const foundSvc =
          res.services.find((s) => s.id === serviceId || s.slug === serviceSlug) ??
          res.services[0];
        const foundPrv =
          res.providers.find((p) => p.id === providerId) ?? res.providers[0];
        setService(foundSvc ?? null);
        setProvider(foundPrv ?? null);
        if (res.dischubConfig.enabledMethods[0]) {
          setMethod(res.dischubConfig.enabledMethods[0]);
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [branchSlug, serviceId, serviceSlug, providerId]);

  const requiresDeposit = Boolean(
    dischub?.enabled && service?.requireDeposit && (service?.depositAmountCents ?? 0) > 0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const parsed = PublicBookingFormSchema.safeParse({ name, phone, email });
    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErr[key] = issue.message;
      }
      setErrors(nextErr);
      return;
    }
    setErrors({});
    if (!service || !date || !time) {
      setSubmitError('Appointment time is missing. Please go back and pick a slot.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await remindwellApi.postPublicBook({
        branchSlug,
        serviceId: service.id,
        providerId: provider?.id ?? 'any',
        date,
        startTime: time,
        patientName: parsed.data.name,
        patientPhone: parsed.data.phone,
        patientEmail: parsed.data.email || undefined,
        paymentMethod: requiresDeposit ? method : undefined,
        payerAccount: requiresDeposit ? payerAccount || parsed.data.phone : undefined,
      });
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      navigate(`/book/${branchSlug}/done?ref=${encodeURIComponent(res.refCode)}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `${err.message} Your details are preserved — tap to try again.`
          : 'Could not reach the clinic right now. Your details are preserved — tap to try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BookingShell
      branch={branch}
      backTo={
        serviceSlug ? `/book/${branchSlug}/${serviceSlug}` : `/book/${branchSlug}`
      }
      backLabel="Change time"
      notFound={notFound}
    >
      <BookingWizard step={3} />

      <h1 className="font-display text-[28px] sm:text-[34px] font-semibold leading-tight text-[#0B1F1C]">
        Confirm your visit
      </h1>

      {loading ? (
        <div className="mt-5">
          <CardSkeleton count={2} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
          {service && (
            <div className="rounded-[12px] border border-[#E4DDD0] bg-[#FFFFFF] p-4 sm:p-5 space-y-1.5 rw-elev">
              <div className="font-mono tabular-nums text-[13px] font-semibold text-[#0F766E]">
                {date ? formatLongDate(date) : 'Selected date'} · {time}
              </div>
              <div className="text-[16px] font-semibold text-[#0B1F1C]">
                {service.name}
              </div>
              <div className="text-[14px] text-[#465B56]">
                {provider?.name ?? 'Next available clinician'} · {service.durationMinutes} min ·{' '}
                <span className="font-mono tabular-nums">{formatCurrency(service.priceCents)}</span>
              </div>
            </div>
          )}

          <div className="rounded-[12px] border border-[#E4DDD0] bg-[#FFFFFF] p-5 sm:p-6 space-y-4 rw-elev">
            <h2 className="text-[15px] font-semibold text-[#0B1F1C]">Your details</h2>
            <TextInput
              label="Full name"
              required
              autoComplete="name"
              placeholder="e.g. Rutendo Mashingaidze"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
            />
            <TextInput
              label="Mobile number (WhatsApp / SMS)"
              required
              type="tel"
              autoComplete="tel"
              placeholder="+263 77 509 1142"
              hint="We send your one-tap confirmation link to this number."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={errors.phone}
            />
            <TextInput
              label="Email (optional)"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />
          </div>

          {requiresDeposit && dischub && service && (
            <div className="rounded-[12px] border border-[#E4DDD0] bg-[#FFFFFF] p-5 sm:p-6 space-y-4 rw-elev">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#0B1F1C]">
                    Booking deposit ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatCurrency(service.depositAmountCents)}
                    </span>
                  </h2>
                  <p className="text-[13px] text-[#465B56] mt-0.5">
                    Credited toward your visit fee. Refunded if you cancel on time.
                  </p>
                </div>
                <DischubLogo compact />
              </div>

              <div
                role="radiogroup"
                aria-label="Choose payment method"
                className="grid grid-cols-2 sm:grid-cols-3 gap-2"
              >
                {dischub.enabledMethods.map((m) => {
                  const meta = DISCHUB_METHODS[m];
                  const active = method === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setMethod(m)}
                      className={`rw-press rounded-[10px] border p-2.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                        active
                          ? 'border-[#0F766E] bg-[#ECFDF5]'
                          : 'border-[#E4DDD0] bg-[#FFFFFF] hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex flex-col items-start gap-1.5 min-w-0">
                        <PaymentMethodLogo method={m} size="sm" />
                        <span className="text-[12px] font-medium text-[#0B1F1C] truncate">
                          {meta.name}
                        </span>
                      </div>
                      {active && <FlatCheck size={13} className="text-[#0F766E] shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <TextInput
                label={DISCHUB_METHODS[method].inputLabel}
                placeholder={DISCHUB_METHODS[method].placeholder}
                value={payerAccount}
                onChange={(e) => setPayerAccount(e.target.value)}
              />
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] text-[#B91C1C] px-4 py-3 text-[14px]"
            >
              {submitError}
            </div>
          )}

          <div className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E4DDD0] bg-[#FAF7F2]/92 backdrop-blur-md px-4 py-3 pb-safe">
            <div className="max-w-[600px] mx-auto">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                tone="light"
                loading={submitting}
              >
                {requiresDeposit && service
                  ? `Pay ${formatCurrency(service.depositAmountCents)} & confirm booking`
                  : 'Confirm booking'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </BookingShell>
  );
}
