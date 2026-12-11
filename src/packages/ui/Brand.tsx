import React from 'react';

export interface FlatCheckProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
  'aria-hidden'?: boolean;
}

/**
 * Remindwell's single owned visual quirk: a geometric flat-cut checkmark
 * (strokeLinecap="butt", strokeLinejoin="miter") used in the brand emblem,
 * favicon, confirmed status pills, booking success states, and assistant done badges.
 */
export function FlatCheck({
  size = 16,
  className = '',
  strokeWidth = 2.6,
  'aria-hidden': ariaHidden = true,
}: FlatCheckProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden={ariaHidden}
    >
      <path
        d="M3.75 10.6L7.9 14.75L16.4 5.75"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="butt"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export interface RemindwellWordmarkProps {
  tone?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

export function RemindwellWordmark({
  tone = 'light',
  compact = false,
  className = '',
}: RemindwellWordmarkProps) {
  const isDark = tone === 'dark';
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`inline-flex items-center justify-center rounded-[8px] shrink-0 ${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        } ${
          isDark
            ? 'bg-[#0F766E] text-[#FAF8F5]'
            : 'bg-[#0B1F1C] text-[#D1FAE5]'
        }`}
        aria-hidden="true"
      >
        <FlatCheck size={compact ? 15 : 17} strokeWidth={2.75} />
      </span>
      <span
        className={`font-semibold tracking-[-0.02em] leading-none ${
          compact ? 'text-[16px]' : 'text-[17px]'
        } ${isDark ? 'text-[#FAF8F5]' : 'text-[#0B1F1C]'}`}
      >
        Remindwell
      </span>
    </span>
  );
}
