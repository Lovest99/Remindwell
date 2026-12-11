import React from 'react';
import { Clock, RefreshCw, X, AlertTriangle } from 'lucide-react';
import type { AppointmentStatus } from '../core/schemas/remindwell';
import { FlatCheck } from './Brand';

const STATUS_META: Record<
  AppointmentStatus,
  {
    label: string;
    classes: string;
    icon: 'check' | 'clock' | 'rescheduled' | 'cancelled' | 'no_show';
  }
> = {
  booked: {
    label: 'Unconfirmed',
    classes:
      'bg-[#F2EDE3] text-[#334642] border-[#DFD7C8] dark:bg-[#122B27] dark:text-[#C5DAD5] dark:border-[#1E4039]',
    icon: 'clock',
  },
  confirmed: {
    label: 'Confirmed',
    classes:
      'bg-[#D1FAE5] text-[#065F46] border-[#A7F3D0] dark:bg-[#0D352D] dark:text-[#A7F3D0] dark:border-[#195346]',
    icon: 'check',
  },
  attended: {
    label: 'Attended',
    classes:
      'bg-[#0F766E] text-[#FAF8F5] border-[#0F766E] dark:bg-[#0F766E] dark:text-[#FAF8F5] dark:border-[#149187]',
    icon: 'check',
  },
  rescheduled: {
    label: 'Rescheduled',
    classes:
      'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] dark:bg-[#33230E] dark:text-[#FCD34D] dark:border-[#563B16]',
    icon: 'rescheduled',
  },
  no_show: {
    label: 'No-show',
    classes:
      'bg-[#FEE2E2] text-[#B91C1C] border-[#FECACA] dark:bg-[#381417] dark:text-[#FCA5A5] dark:border-[#602126]',
    icon: 'no_show',
  },
  cancelled: {
    label: 'Cancelled',
    classes:
      'bg-[#EFEAE0] text-[#5A6C68] border-[#DFD7C8] dark:bg-[#0F201D] dark:text-[#7E9B94] dark:border-[#1A3933]',
    icon: 'cancelled',
  },
};

export interface StatusPillProps {
  status: AppointmentStatus;
  className?: string;
}

export function StatusPill({ status, className = '' }: StatusPillProps) {
  const cfg = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[11px] font-medium tracking-[0.01em] leading-5 whitespace-nowrap ${cfg.classes} ${className}`}
    >
      {cfg.icon === 'check' && <FlatCheck size={11} strokeWidth={3} />}
      {cfg.icon === 'clock' && <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {cfg.icon === 'rescheduled' && (
        <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      {cfg.icon === 'no_show' && (
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      {cfg.icon === 'cancelled' && <X className="w-3 h-3 shrink-0" aria-hidden="true" />}
      <span>{cfg.label}</span>
    </span>
  );
}
