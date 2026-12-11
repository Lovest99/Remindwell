import React from 'react';
import { motion } from 'motion/react';
import { FlatCheck } from './Brand';
import { RW_SPRING_SNAPPY } from './motion';

const STEPS = [
  { id: 1, label: 'Service' },
  { id: 2, label: 'Time' },
  { id: 3, label: 'Details' },
] as const;

export function BookingWizard({ step }: { step: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Booking progress" className="mb-5">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((s) => {
          const done = step > s.id;
          const active = step === s.id;
          return (
            <li
              key={s.id}
              className={`relative rounded-[10px] border px-3 py-2 flex items-center gap-2 transition-colors ${
                active
                  ? 'border-[#0B1F1C] bg-[#FFFFFF] rw-specular-rim-light'
                  : done
                  ? 'border-[#A7F3D0] bg-[#ECFDF5]/90'
                  : 'border-[#E4DDD0] bg-[#F2EDE3]/60'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="booking-wizard-active"
                  transition={RW_SPRING_SNAPPY}
                  className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-[#0F766E]"
                />
              )}
              <span
                className={`inline-flex items-center justify-center w-5 h-5 rounded-[5px] font-mono tabular-nums text-[11px] font-semibold shrink-0 ${
                  done
                    ? 'bg-[#0F766E] text-[#FAF8F5]'
                    : active
                    ? 'bg-[#0B1F1C] text-[#FAF8F5]'
                    : 'bg-[#E4DDD0] text-[#5A6C68]'
                }`}
              >
                {done ? <FlatCheck size={11} strokeWidth={3} /> : s.id}
              </span>
              <span
                className={`text-[13px] truncate ${
                  active
                    ? 'font-semibold text-[#0B1F1C]'
                    : done
                    ? 'text-[#065F46] font-medium'
                    : 'text-[#647772]'
                }`}
              >
                {s.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
