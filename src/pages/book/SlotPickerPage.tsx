import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Branch, Provider, Service, TimeSlot } from '../../packages/core/schemas/remindwell';
import { formatCurrency, formatLongDate, getTodayISO } from '../../packages/core/utils/format';
import {
  BookingWizard,
  buttonClasses,
  CardSkeleton,
  DateStrip,
  SlotGrid,
} from '../../packages/ui';
import { BookingShell } from '../../shells/BookingShell';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function SlotPickerPage() {
  const { branchSlug = 'avondale-main', serviceSlug = '' } = useParams();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [providerId, setProviderId] = useState('any');
  const [date, setDate] = useState(() => getTodayISO());
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  usePageMeta({
    title: service ? `${service.name} — Pick a time` : 'Pick an appointment time — Remindwell',
    description: 'Choose your preferred clinician and a 15-minute appointment time.',
    canonicalPath: `/book/${branchSlug}/${serviceSlug}`,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSelectedSlot(null);
    remindwellApi
      .getPublicSlots({ branchSlug, serviceSlug, providerId, date })
      .then((res) => {
        if (!active) return;
        setBranch(res.branch);
        setService(res.service);
        setProviders(res.providers);
        setSlots(res.slots);
        setNotFound(false);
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
  }, [branchSlug, serviceSlug, providerId, date]);

  const confirmQuery =
    service && selectedSlot
      ? `/book/${branchSlug}/confirm?serviceId=${encodeURIComponent(
          service.id
        )}&serviceSlug=${encodeURIComponent(service.slug)}&providerId=${encodeURIComponent(
          selectedSlot.providerId
        )}&date=${encodeURIComponent(date)}&time=${encodeURIComponent(
          selectedSlot.startTime
        )}`
      : null;

  return (
    <BookingShell
      branch={branch}
      backTo={`/book/${branchSlug}`}
      backLabel="Services"
      notFound={notFound}
    >
      <BookingWizard step={2} />

      {service && (
        <div className="mb-5">
          <h1 className="font-display text-[28px] sm:text-[34px] font-semibold leading-tight text-[#0B1F1C]">
            Pick a day and time
          </h1>
          <p className="mt-1.5 text-[14px] text-[#465B56]">
            {service.name} ·{' '}
            <span className="font-mono tabular-nums">
              {service.durationMinutes} min · {formatCurrency(service.priceCents)}
            </span>
          </p>
        </div>
      )}

      {/* Provider selector */}
      {providers.length > 0 && (
        <div className="mb-5">
          <p className="text-[13px] font-medium text-[#0B1F1C] mb-2">Clinician</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setProviderId('any')}
              className={`rw-press min-h-[42px] rounded-[8px] border px-3.5 py-2 text-[14px] font-medium cursor-pointer ${
                providerId === 'any'
                  ? 'bg-[#0B1F1C] text-[#FAF8F5] border-[#0B1F1C]'
                  : 'bg-[#FFFFFF] text-[#0B1F1C] border-[#E4DDD0] hover:bg-[#F2EDE3]/70'
              }`}
            >
              Any available
            </button>
            {providers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProviderId(p.id)}
                className={`rw-press min-h-[42px] rounded-[8px] border px-3.5 py-2 text-[14px] font-medium cursor-pointer ${
                  providerId === p.id
                    ? 'bg-[#0B1F1C] text-[#FAF8F5] border-[#0B1F1C]'
                    : 'bg-[#FFFFFF] text-[#0B1F1C] border-[#E4DDD0] hover:bg-[#F2EDE3]/70'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Date strip */}
      <div className="mb-5">
        <p className="text-[13px] font-medium text-[#0B1F1C] mb-2">Date</p>
        <DateStrip selectedDate={date} onChange={setDate} />
      </div>

      {/* 15-min slot grid */}
      <div>
        <p className="text-[13px] font-medium text-[#0B1F1C] mb-2">
          Open times for {formatLongDate(date)}
        </p>
        {loading ? (
          <CardSkeleton count={2} />
        ) : (
          <SlotGrid
            slots={slots}
            selectedStartTime={selectedSlot?.startTime ?? null}
            onSelect={(slot) => setSelectedSlot(slot)}
          />
        )}
      </div>

      {/* Translucent sticky bottom bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E4DDD0] bg-[#FAF7F2]/92 backdrop-blur-md px-4 py-3 pb-safe">
        <div className="max-w-[600px] mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            {selectedSlot ? (
              <>
                <div className="font-mono tabular-nums text-[14px] font-semibold text-[#0B1F1C]">
                  {formatLongDate(date)} · {selectedSlot.startTime}
                </div>
                <div className="text-[12px] text-[#5A6C68] truncate">
                  {selectedSlot.providerName}
                </div>
              </>
            ) : (
              <div className="text-[14px] text-[#5A6C68]">
                Tap any open time above
              </div>
            )}
          </div>

          {confirmQuery ? (
            <Link
              to={confirmQuery}
              className={buttonClasses({ variant: 'primary', size: 'lg', tone: 'light' })}
            >
              Continue
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={`${buttonClasses({
                variant: 'primary',
                size: 'lg',
                tone: 'light',
              })} opacity-45 pointer-events-none`}
            >
              Continue
            </span>
          )}
        </div>
      </div>
    </BookingShell>
  );
}
