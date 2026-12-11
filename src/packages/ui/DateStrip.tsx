import React from 'react';
import { motion } from 'motion/react';
import { addDays, getTodayISO } from '../core/utils/format';
import { RW_SPRING_SNAPPY } from './motion';

export interface DateStripProps {
  selectedDate: string;
  onChange: (dateISO: string) => void;
  daysCount?: number;
}

export function DateStrip({
  selectedDate,
  onChange,
  daysCount = 14,
}: DateStripProps) {
  const today = getTodayISO();
  const dates = Array.from({ length: daysCount }, (_, i) => addDays(today, i));

  return (
    <div
      role="radiogroup"
      aria-label="Choose a date"
      className="flex gap-2 overflow-x-auto pb-1.5 -mx-1 px-1"
    >
      {dates.map((iso) => {
        const [y, m, d] = iso.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const weekday =
          iso === today
            ? 'Today'
            : dt.toLocaleDateString('en-US', { weekday: 'short' });
        const dayNum = dt.getDate();
        const monthShort = dt.toLocaleDateString('en-US', { month: 'short' });
        const active = iso === selectedDate;

        return (
          <motion.button
            key={iso}
            type="button"
            role="radio"
            aria-checked={active}
            whileTap={{ scale: 0.96 }}
            onClick={() => onChange(iso)}
            className={`relative shrink-0 min-w-[68px] min-h-[68px] rounded-[10px] border px-3 py-2 flex flex-col items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              active
                ? 'border-[#1E4039] text-[#FAF8F5]'
                : 'bg-[#FFFFFF] text-[#0B1F1C] border-[#E4DDD0] hover:border-[#0F766E] hover:bg-[#F2EDE3]/60 rw-specular-rim-light'
            }`}
          >
            {active && (
              <motion.span
                layoutId="date-strip-active"
                transition={RW_SPRING_SNAPPY}
                className="absolute inset-0 rounded-[9px] bg-gradient-to-b from-[#13322C] to-[#0B1F1C] shadow-[inset_0_1px_0_rgba(167,243,208,0.2)]"
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 text-[11px] font-medium ${
                active ? 'text-[#A7F3D0]' : 'text-[#5A6C68]'
              }`}
            >
              {weekday}
            </span>
            <span className="relative z-10 font-mono tabular-nums text-[17px] font-semibold leading-tight mt-0.5">
              {dayNum}
            </span>
            <span
              className={`relative z-10 text-[11px] ${
                active ? 'text-[#9DB5AF]' : 'text-[#788A86]'
              }`}
            >
              {monthShort}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
