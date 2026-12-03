import type { TimeSlot } from '../core/schemas/remindwell';
import { Skeleton } from './Skeleton';

export interface SlotGridProps {
  slots: TimeSlot[];
  selectedStartTime: string | null;
  onSelectSlot: (slot: TimeSlot) => void;
  loading?: boolean;
  onNextAvailableClick?: () => void;
  nextAvailableLabel?: string;
}

export function SlotGrid({
  slots,
  selectedStartTime,
  onSelectSlot,
  loading = false,
  onNextAvailableClick,
  nextAvailableLabel,
}: SlotGridProps) {
  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-3.5 w-20" />
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-[46px] rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center space-y-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">No slots open on this day</p>
          <p className="text-xs text-slate-500 mt-1">
            The clinic or selected provider is unavailable on this date.
          </p>
        </div>
        {onNextAvailableClick && nextAvailableLabel && (
          <button
            type="button"
            onClick={onNextAvailableClick}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-900 transition-colors cursor-pointer"
          >
            Jump to {nextAvailableLabel}
          </button>
        )}
      </div>
    );
  }

  const morningSlots = slots.filter((s) => s.startTime < '12:00');
  const afternoonSlots = slots.filter((s) => s.startTime >= '12:00');
  const hasAnyAvailable = slots.some((s) => s.available);

  const renderGroup = (title: string, groupSlots: TimeSlot[]) => {
    if (groupSlots.length === 0) return null;
    const openCount = groupSlots.filter((s) => s.available).length;
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-medium text-slate-700">{title}</span>
          <span className="tabular-nums">{openCount} open</span>
        </div>
        <div
          className="grid grid-cols-3 sm:grid-cols-4 gap-2"
          role="radiogroup"
          aria-label={`${title} 15-minute time slots`}
        >
          {groupSlots.map((slot) => {
            const isSelected = selectedStartTime === slot.startTime && slot.available;
            return (
              <button
                key={slot.startTime}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={!slot.available}
                onClick={() => onSelectSlot(slot)}
                style={
                  isSelected
                    ? {
                        backgroundColor: 'var(--brand-primary, #0f766e)',
                        borderColor: 'var(--brand-primary, #0f766e)',
                      }
                    : undefined
                }
                className={`min-h-[46px] px-2 py-2.5 rounded-xl border font-mono text-sm font-medium tabular-nums transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  !slot.available
                    ? 'bg-slate-50/80 border-slate-100 text-slate-300 line-through cursor-not-allowed active:scale-100'
                    : isSelected
                    ? 'text-white shadow-xs cursor-pointer'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-slate-400 hover:bg-slate-50 cursor-pointer'
                }`}
              >
                {slot.startTime}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {!hasAnyAvailable && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
          All times on this day are fully booked. Try another date above.
        </p>
      )}
      {renderGroup('Morning', morningSlots)}
      {renderGroup('Afternoon', afternoonSlots)}
    </div>
  );
}
