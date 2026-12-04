import React, { useRef, useState } from 'react';
import {
  Check,
  CalendarClock,
  UserX,
  CheckCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { Appointment, AppointmentStatus } from '../core/schemas/remindwell';
import { STATUS_ACCENT_BAR, StatusPill } from './StatusPill';
import { Button } from './Button';

export interface TimelineProps {
  appointments: Appointment[];
  pendingIds?: Set<string>;
  onQuickStatus: (appointment: Appointment, status: AppointmentStatus) => void;
  onReschedule: (appointment: Appointment) => void;
  onSelectAppointment?: (appointment: Appointment) => void;
}

interface TimelineRowProps {
  appointment: Appointment;
  isPending: boolean;
  onQuickStatus: (appointment: Appointment, status: AppointmentStatus) => void;
  onReschedule: (appointment: Appointment) => void;
  onSelect?: (appointment: Appointment) => void;
}

const SWIPE_TRAY_WIDTH = 256;

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function TimelineRow({
  appointment,
  isPending,
  onQuickStatus,
  onReschedule,
  onSelect,
}: TimelineRowProps) {
  const [swipeOpen, setSwipeOpen] = useState(false);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const isHorizontalDrag = useRef<boolean | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    isHorizontalDrag.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;

    if (isHorizontalDrag.current === null) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        isHorizontalDrag.current = Math.abs(dx) > Math.abs(dy);
      }
      return;
    }

    if (!isHorizontalDrag.current) return;

    const base = swipeOpen ? -SWIPE_TRAY_WIDTH : 0;
    const raw = base + dx;
    const clamped = Math.max(-SWIPE_TRAY_WIDTH - 16, Math.min(12, raw));
    setDragOffset(clamped);
  };

  const handleTouchEnd = () => {
    if (dragOffset !== null) {
      const shouldOpen = swipeOpen
        ? dragOffset < -SWIPE_TRAY_WIDTH + 48
        : dragOffset < -64;
      setSwipeOpen(shouldOpen);
    }
    setDragOffset(null);
    touchStartX.current = null;
    touchStartY.current = null;
    isHorizontalDrag.current = null;
  };

  const triggerAndClose = (status: AppointmentStatus) => {
    setSwipeOpen(false);
    onQuickStatus(appointment, status);
  };

  const currentTranslateX = dragOffset !== null ? dragOffset : swipeOpen ? -SWIPE_TRAY_WIDTH : 0;
  const isDragging = dragOffset !== null;
  const showTray = swipeOpen || (dragOffset !== null && dragOffset < -8);

  return (
    <div
      className="relative overflow-hidden bg-white transition-colors hover:bg-slate-50/70"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Mobile swipe action tray revealed behind row */}
      <div
        className={`md:hidden absolute inset-y-0 right-0 flex items-stretch transition-opacity duration-150 ${
          showTray ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        style={{ width: `${SWIPE_TRAY_WIDTH}px` }}
        aria-hidden={!swipeOpen}
      >
        <button
          type="button"
          tabIndex={swipeOpen ? 0 : -1}
          onClick={() => triggerAndClose('confirmed')}
          className="flex-1 bg-emerald-600 active:bg-emerald-700 text-white text-[11px] font-medium flex flex-col items-center justify-center gap-1"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          Confirm
        </button>
        <button
          type="button"
          tabIndex={swipeOpen ? 0 : -1}
          onClick={() => {
            setSwipeOpen(false);
            onReschedule(appointment);
          }}
          className="flex-1 bg-amber-500 active:bg-amber-600 text-white text-[11px] font-medium flex flex-col items-center justify-center gap-1"
        >
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          Move
        </button>
        <button
          type="button"
          tabIndex={swipeOpen ? 0 : -1}
          onClick={() => triggerAndClose('no_show')}
          className="flex-1 bg-red-600 active:bg-red-700 text-white text-[11px] font-medium flex flex-col items-center justify-center gap-1"
        >
          <UserX className="h-4 w-4" aria-hidden="true" />
          No-show
        </button>
        <button
          type="button"
          tabIndex={swipeOpen ? 0 : -1}
          onClick={() => triggerAndClose('attended')}
          className="flex-1 bg-emerald-900 active:bg-emerald-950 text-white text-[11px] font-medium flex flex-col items-center justify-center gap-1"
        >
          <CheckCheck className="h-4 w-4" aria-hidden="true" />
          Attended
        </button>
      </div>

      {/* Main row content (slides smoothly on mobile touch drag) */}
      <div
        style={
          currentTranslateX !== 0
            ? { transform: `translateX(${currentTranslateX}px)` }
            : undefined
        }
        className={`relative bg-white flex items-stretch md:!transform-none ${
          isDragging ? '' : 'transition-transform duration-200 ease-out'
        } ${isPending ? 'opacity-65' : ''}`}
      >
        {/* Colored status accent line on left per status */}
        <div
          className={`w-1 shrink-0 transition-colors ${STATUS_ACCENT_BAR[appointment.status]}`}
          aria-hidden="true"
        />

        {/* Mono time column */}
        <div className="w-[74px] sm:w-[88px] shrink-0 py-4 pl-3 sm:pl-4 pr-2 flex flex-col justify-center border-r border-slate-100">
          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums tracking-tight">
            {appointment.startTime}
          </span>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums mt-0.5">
            {appointment.endTime}
          </span>
        </div>

        {/* Appointment body + actions */}
        <div className="flex-1 min-w-0 px-3.5 sm:px-4 py-3.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex items-start justify-between gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => (swipeOpen ? setSwipeOpen(false) : onSelect?.(appointment))}
              className="text-left min-w-0 flex-1 flex items-start gap-3 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-xl"
            >
              <div
                aria-hidden="true"
                className="hidden sm:flex h-9 w-9 rounded-full bg-slate-100 text-slate-700 font-semibold text-xs items-center justify-center shrink-0 mt-0.5 group-hover:bg-teal-50 group-hover:text-teal-800 transition-colors"
              >
                {getInitials(appointment.patientName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-teal-800 transition-colors truncate">
                    {appointment.patientName}
                  </span>
                  <StatusPill status={appointment.status} />
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
                  <span className="text-slate-700 font-medium">{appointment.serviceName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{appointment.providerName}</span>
                  {appointment.depositPaid && (
                    <>
                      <span className="hidden sm:inline" aria-hidden="true">
                        ·
                      </span>
                      <span className="hidden sm:inline text-emerald-700 font-medium">
                        Deposit paid
                      </span>
                    </>
                  )}
                </div>
              </div>
            </button>

            {/* Mobile compact swipe-tray button (44px target) */}
            <button
              type="button"
              onClick={() => setSwipeOpen((s) => !s)}
              aria-expanded={swipeOpen}
              aria-label={
                swipeOpen
                  ? `Close actions for ${appointment.patientName}`
                  : `Status actions for ${appointment.patientName}`
              }
              className={`md:hidden min-h-[44px] min-w-[44px] -mr-1.5 inline-flex items-center justify-center rounded-xl transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                swipeOpen
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Desktop / tablet quick actions */}
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <Button
              size="sm"
              variant={appointment.status === 'confirmed' ? 'primary' : 'secondary'}
              disabled={isPending || appointment.status === 'confirmed'}
              onClick={() => onQuickStatus(appointment, 'confirmed')}
              aria-label={`Confirm ${appointment.patientName}`}
            >
              <Check className="h-3.5 w-3.5" />
              Confirm
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={isPending}
              onClick={() => onReschedule(appointment)}
              aria-label={`Reschedule ${appointment.patientName}`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Reschedule
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending || appointment.status === 'no_show'}
              onClick={() => onQuickStatus(appointment, 'no_show')}
              className="text-red-700 hover:bg-red-50 hover:text-red-800"
              aria-label={`Mark ${appointment.patientName} no-show`}
            >
              No-show
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending || appointment.status === 'attended'}
              onClick={() => onQuickStatus(appointment, 'attended')}
              className="text-emerald-900 hover:bg-emerald-50"
              aria-label={`Mark ${appointment.patientName} attended`}
            >
              Attended
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Timeline({
  appointments,
  pendingIds,
  onQuickStatus,
  onReschedule,
  onSelectAppointment,
}: TimelineProps) {
  return (
    <div
      className="divide-y divide-slate-200/90 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs"
      role="list"
      aria-label="Daily appointment timeline"
    >
      {appointments.map((apt) => (
        <div key={apt.id} role="listitem">
          <TimelineRow
            appointment={apt}
            isPending={Boolean(pendingIds?.has(apt.id))}
            onQuickStatus={onQuickStatus}
            onReschedule={onReschedule}
            onSelect={onSelectAppointment}
          />
        </div>
      ))}
    </div>
  );
}
