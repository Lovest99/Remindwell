import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Branch, Provider, Service, TimeSlot } from '../../packages/core/schemas/remindwell';
import { addDays, formatCurrency, formatLongDate, getTodayISO } from '../../packages/core/utils/format';
import {
  Button,
  DateStrip,
  Skeleton,
  SlotGrid,
  useBookingWizard,
} from '../../packages/ui';

export function SlotPickerPage() {
  const { branchSlug = 'avondale-main', serviceSlug = '' } = useParams();
  const navigate = useNavigate();
  const { draft, updateDraft } = useBookingWizard();

  const todayISO = useMemo(() => getTodayISO(), []);
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    draft.serviceSlug === serviceSlug && draft.providerId ? draft.providerId : 'any'
  );
  const [selectedDate, setSelectedDate] = useState<string>(
    draft.serviceSlug === serviceSlug && draft.date ? draft.date : todayISO
  );
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [failedAvatars, setFailedAvatars] = useState<Set<string>>(new Set());

  const loadSlots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await remindwellApi.getPublicSlots({
        branchSlug,
        serviceSlug,
        providerId: selectedProviderId,
        date: selectedDate,
      });
      setBranch(res.branch);
      setService(res.service);
      setProviders(res.providers);
      setSlots(res.slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load available slots.');
    } finally {
      setLoading(false);
    }
  }, [branchSlug, serviceSlug, selectedProviderId, selectedDate]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const handleSelectProvider = (pid: string) => {
    setSelectedProviderId(pid);
    setSelectedSlot(null);
  };

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    setSelectedSlot(null);
  };

  const nextDayISO = useMemo(() => addDays(selectedDate, 1), [selectedDate]);

  const handleContinue = () => {
    if (!service || !selectedSlot) return;
    const chosenProvider =
      selectedProviderId === 'any'
        ? selectedSlot.providerName
        : providers.find((p) => p.id === selectedProviderId)?.name ?? selectedSlot.providerName;

    updateDraft({
      branchSlug: branch?.slug ?? branchSlug,
      branchName: branch?.name ?? '',
      branchAddress: branch?.address ?? '',
      serviceId: service.id,
      serviceSlug: service.slug,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      priceCents: service.priceCents,
      requireDeposit: service.requireDeposit,
      depositAmountCents: service.depositAmountCents,
      providerId: selectedProviderId === 'any' ? selectedSlot.providerId : selectedProviderId,
      providerName: chosenProvider,
      date: selectedDate,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
    });
    navigate(`/book/${branch?.slug ?? branchSlug}/confirm`);
  };

  return (
    <div className="space-y-6 pb-24">
      <div className="space-y-2">
        <Link
          to={`/book/${branchSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 min-h-[36px]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All services
        </Link>

        {service ? (
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {service.name}
            </h1>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {service.durationMinutes} min · {formatCurrency(service.priceCents)}
              {service.requireDeposit && service.depositAmountCents > 0
                ? ` · ${formatCurrency(service.depositAmountCents)} deposit`
                : ''}
            </p>
          </div>
        ) : loading ? (
          <div className="space-y-2">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-36" />
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center space-y-3">
          <AlertCircle className="h-6 w-6 text-red-600 mx-auto" />
          <p className="text-sm text-red-900">{error}</p>
          <div className="flex justify-center gap-2">
            <Button size="sm" variant="secondary" onClick={loadSlots}>
              Retry
            </Button>
            <Link to={`/book/${branchSlug}`}>
              <Button size="sm" variant="ghost">
                Back to services
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Provider chips: wrapping grid (zero horizontal scroll), "Any" first */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold text-slate-600">Choose a provider</h2>
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Provider"
            >
              <button
                type="button"
                role="radio"
                aria-checked={selectedProviderId === 'any'}
                onClick={() => handleSelectProvider('any')}
                className={`min-h-[44px] pl-2 pr-3.5 py-1.5 rounded-full border inline-flex items-center gap-2 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  selectedProviderId === 'any'
                    ? 'bg-gradient-to-r from-slate-900 to-teal-950 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <span
                  className={`h-7 w-7 rounded-full inline-flex items-center justify-center text-[11px] font-bold ${
                    selectedProviderId === 'any'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  Any
                </span>
                <span>Any provider</span>
              </button>

              {providers.map((prv) => {
                const active = selectedProviderId === prv.id;
                const showImg = Boolean(prv.avatarUrl && !failedAvatars.has(prv.id));
                return (
                  <button
                    key={prv.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectProvider(prv.id)}
                    className={`min-h-[44px] pl-2 pr-3.5 py-1.5 rounded-full border inline-flex items-center gap-2 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      active
                        ? 'bg-gradient-to-r from-slate-900 to-teal-950 text-white border-slate-900 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {showImg ? (
                      <img
                        src={prv.avatarUrl}
                        alt={prv.name}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedAvatars((prev) => {
                            const next = new Set(prev);
                            next.add(prv.id);
                            return next;
                          })
                        }
                        className="h-7 w-7 rounded-full object-cover object-top shrink-0"
                      />
                    ) : (
                      <span
                        className={`h-7 w-7 rounded-full inline-flex items-center justify-center text-[11px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {prv.initials}
                      </span>
                    )}
                    <span className="whitespace-nowrap">{prv.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Date strip: next 14 days, today first */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold text-slate-600">Choose a date</h2>
            <DateStrip selectedDate={selectedDate} onSelectDate={handleSelectDate} days={14} />
          </section>

          {/* 15-min Slot grid (grouped Morning/Afternoon) */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-semibold text-slate-600">Choose a time</h2>
            <SlotGrid
              slots={slots}
              selectedStartTime={selectedSlot?.startTime ?? null}
              onSelectSlot={setSelectedSlot}
              loading={loading}
              onNextAvailableClick={() => handleSelectDate(nextDayISO)}
              nextAvailableLabel={formatLongDate(nextDayISO)}
            />
          </section>
        </>
      )}

      {/* Sticky bottom CTA bar with safe-area padding */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_16px_rgba(15,23,42,0.04)]">
        <div className="max-w-[600px] mx-auto px-4 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button
            variant="brand"
            size="lg"
            fullWidth
            disabled={!selectedSlot || !service}
            onClick={handleContinue}
          >
            <span className="truncate" aria-live="polite">
              {selectedSlot && service
                ? `Continue with ${service.name} at ${selectedSlot.startTime}`
                : 'Select a time slot to continue'}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
