import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, User } from 'lucide-react';
import { formatCurrency, formatLongDate } from '../core/utils/format';

export interface BookingDraft {
  branchSlug: string;
  branchName: string;
  branchAddress: string;
  serviceId: string;
  serviceSlug: string;
  serviceName: string;
  durationMinutes: number;
  priceCents: number;
  requireDeposit: boolean;
  depositAmountCents: number;
  providerId: string;
  providerName: string;
  date: string;
  startTime: string;
  endTime: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
}

const DRAFT_STORAGE_KEY = 'remindwell_booking_draft_v1';

const EMPTY_DRAFT: BookingDraft = {
  branchSlug: '',
  branchName: '',
  branchAddress: '',
  serviceId: '',
  serviceSlug: '',
  serviceName: '',
  durationMinutes: 30,
  priceCents: 0,
  requireDeposit: false,
  depositAmountCents: 0,
  providerId: 'any',
  providerName: 'Any available provider',
  date: '',
  startTime: '',
  endTime: '',
  patientName: '',
  patientPhone: '',
  patientEmail: '',
};

interface BookingWizardContextValue {
  draft: BookingDraft;
  updateDraft: (patch: Partial<BookingDraft>) => void;
  clearDraft: () => void;
}

const BookingWizardContext = createContext<BookingWizardContextValue | null>(null);

export function BookingWizardProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<BookingDraft>(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        return { ...EMPTY_DRAFT, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage failures
    }
    return EMPTY_DRAFT;
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
  }, [draft]);

  const updateDraft = useCallback((patch: Partial<BookingDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearDraft = useCallback(() => {
    setDraft(EMPTY_DRAFT);
    try {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return (
    <BookingWizardContext.Provider value={{ draft, updateDraft, clearDraft }}>
      {children}
    </BookingWizardContext.Provider>
  );
}

export function useBookingWizard() {
  const ctx = useContext(BookingWizardContext);
  if (!ctx) throw new Error('useBookingWizard must be used within BookingWizardProvider');
  return ctx;
}

export function BookingSummaryCard({
  serviceName,
  durationMinutes,
  priceCents,
  providerName,
  date,
  startTime,
  branchName,
  branchAddress,
}: {
  serviceName: string;
  durationMinutes: number;
  priceCents: number;
  providerName: string;
  date: string;
  startTime: string;
  branchName: string;
  branchAddress: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
      <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{serviceName}</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{durationMinutes} minutes</p>
        </div>
        <span className="font-mono text-base font-semibold text-slate-900 tabular-nums shrink-0">
          {formatCurrency(priceCents)}
        </span>
      </div>

      <dl className="space-y-2.5 text-sm">
        <div className="flex items-center gap-3 text-slate-700">
          <User className="h-4 w-4 text-slate-400 shrink-0" />
          <dt className="sr-only">Provider</dt>
          <dd>{providerName}</dd>
        </div>
        <div className="flex items-center gap-3 text-slate-700">
          <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
          <dt className="sr-only">Date</dt>
          <dd>{date ? formatLongDate(date) : '—'}</dd>
        </div>
        <div className="flex items-center gap-3 text-slate-700">
          <Clock className="h-4 w-4 text-slate-400 shrink-0" />
          <dt className="sr-only">Time</dt>
          <dd className="font-mono tabular-nums">{startTime || '—'}</dd>
        </div>
        <div className="flex items-start gap-3 text-slate-700">
          <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
          <dt className="sr-only">Branch</dt>
          <dd>
            <span className="font-medium text-slate-900">{branchName}</span>
            <span className="block text-xs text-slate-500">{branchAddress}</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
