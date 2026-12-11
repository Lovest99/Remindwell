import React from 'react';
import { motion } from 'motion/react';
import type { TimeSlot } from '../core/schemas/remindwell';
import { RW_SPRING_SNAPPY } from './motion';

export interface SlotGridProps {
  slots: TimeSlot[];
  selectedStartTime: string | null;
  onSelect: (slot: TimeSlot) => void;
  emptyMessage?: string;
}

export function SlotGrid({
  slots,
  selectedStartTime,
  onSelect,
  emptyMessage = 'No open times on this day. Try the next date above.',
}: SlotGridProps) {
  const available = slots.filter((s) => s.available);

  if (available.length === 0) {
    return (
      <div className="rounded-[10px] border border-[#E4DDD0] bg-[#FFFFFF] rw-specular-rim-light p-6 text-center">
        <p className="text-[14px] text-[#465B56]">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Available appointment times"
      className="grid grid-cols-3 sm:grid-cols-4 gap-2"
    >
      {available.map((slot) => {
        const active = selectedStartTime === slot.startTime;
        return (
          <motion.button
            key={`${slot.startTime}-${slot.providerId}`}
            type="button"
            role="radio"
            aria-checked={active}
            whileTap={{ scale: 0.96 }}
            onClick={() => onSelect(slot)}
            className={`relative min-h-[48px] rounded-[9px] border font-mono tabular-nums text-[14px] font-medium px-2 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
              active
                ? 'border-[#0F766E] text-[#FAF8F5]'
                : 'bg-[#FFFFFF] text-[#0B1F1C] border-[#E4DDD0] hover:border-[#0F766E] hover:bg-[#F2EDE3]/70 rw-specular-rim-light'
            }`}
          >
            {active && (
              <motion.span
                layoutId="slot-grid-active"
                transition={RW_SPRING_SNAPPY}
                className="absolute inset-0 rounded-[8px] bg-gradient-to-b from-[#138A80] to-[#0F766E] rw-gloss-btn"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{slot.startTime}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
