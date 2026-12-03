import { addDays, getTodayISO } from '../core/utils/format';

export interface DateStripProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  days?: number;
  startDate?: string;
}

export function DateStrip({
  selectedDate,
  onSelectDate,
  days = 14,
  startDate = getTodayISO(),
}: DateStripProps) {
  const todayISO = getTodayISO();

  const dateList = Array.from({ length: days }, (_, idx) => {
    const iso = addDays(startDate, idx);
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const isSunday = dt.getDay() === 0;
    return {
      iso,
      isToday: iso === todayISO,
      isSunday,
      weekday: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: dt.getDate(),
      month: dt.toLocaleDateString('en-US', { month: 'short' }),
    };
  });

  return (
    <div
      className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1 snap-x snap-mandatory"
      role="listbox"
      aria-label="Choose appointment date"
    >
      {dateList.map((item) => {
        const selected = item.iso === selectedDate;
        return (
          <button
            key={item.iso}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => onSelectDate(item.iso)}
            style={
              selected
                ? {
                    backgroundColor: 'var(--brand-primary, #0f766e)',
                    borderColor: 'var(--brand-primary, #0f766e)',
                  }
                : undefined
            }
            className={`snap-start min-w-[66px] min-h-[72px] px-2.5 py-2 rounded-2xl border flex flex-col items-center justify-center gap-0.5 shrink-0 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
              selected
                ? 'text-white shadow-sm'
                : item.isSunday
                ? 'bg-slate-50 border-slate-200/70 text-slate-400 hover:border-slate-300'
                : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <span
              className={`text-[11px] font-medium ${
                selected ? 'text-white/85' : 'text-slate-500'
              }`}
            >
              {item.isToday ? 'Today' : item.weekday}
            </span>
            <span className="text-base font-bold tabular-nums leading-tight">
              {item.dayNum}
            </span>
            <span
              className={`text-[10px] font-medium ${
                selected ? 'text-white/80' : 'text-slate-400'
              }`}
            >
              {item.month}
            </span>
          </button>
        );
      })}
    </div>
  );
}
