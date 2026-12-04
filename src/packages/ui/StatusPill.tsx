import {
  Clock,
  CheckCircle2,
  CalendarClock,
  Ban,
  UserX,
  CheckCheck,
} from 'lucide-react';
import type { AppointmentStatus } from '../core/schemas/remindwell';

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  booked: 'Booked',
  confirmed: 'Confirmed',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
  no_show: 'No-show',
  attended: 'Attended',
};

export const STATUS_PILL_CLASSES: Record<AppointmentStatus, string> = {
  booked: 'bg-blue-50 text-blue-700 border-blue-200/90',
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200/90',
  rescheduled: 'bg-amber-50 text-amber-800 border-amber-200/90',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200/90',
  no_show: 'bg-red-50 text-red-700 border-red-200/90',
  attended: 'bg-emerald-900 text-emerald-50 border-emerald-900',
};

export const STATUS_ACCENT_BAR: Record<AppointmentStatus, string> = {
  booked: 'bg-blue-500',
  confirmed: 'bg-emerald-500',
  rescheduled: 'bg-amber-500',
  cancelled: 'bg-slate-400',
  no_show: 'bg-red-500',
  attended: 'bg-emerald-900',
};

const STATUS_ICONS: Record<AppointmentStatus, typeof Clock> = {
  booked: Clock,
  confirmed: CheckCircle2,
  rescheduled: CalendarClock,
  cancelled: Ban,
  no_show: UserX,
  attended: CheckCheck,
};

export interface StatusPillProps {
  status: AppointmentStatus;
  className?: string;
}

export function StatusPill({ status, className = '' }: StatusPillProps) {
  const Icon = STATUS_ICONS[status];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 ${STATUS_PILL_CLASSES[status]} ${className}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
