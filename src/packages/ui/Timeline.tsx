import React, { useRef, useState } from 'react';
import { CalendarClock, ChevronRight, MoreHorizontal } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Appointment, AppointmentStatus } from '../core/schemas/remindwell';
import { formatCurrency } from '../core/utils/format';
import { StatusPill } from './StatusPill';
import { Button } from './Button';
import { RW_SPRING_SNAPPY } from './motion';

export interface TimelineProps {
  appointments: Appointment[];
  onSelect: (appointment: Appointment) => void;
  onStatusChange: (appointment: Appointment, nextStatus: AppointmentStatus) => void;
  onReschedule: (appointment: Appointment) => void;
  busyId?: string | null;
}

function getPrimaryAction(
  apt: Appointment
): { label: string; nextStatus: AppointmentStatus } | null {
  if (apt.status === 'booked' || apt.status === 'rescheduled') {
    return { label: 'Confirm', nextStatus: 'confirmed' };
  }
  if (apt.status === 'confirmed') {
    return { label: 'Mark attended', nextStatus: 'attended' };
  }
  return null;
}

function TimelineRow({
  apt,
  onSelect,
  onStatusChange,
  onReschedule,
  busy,
}: {
  apt: Appointment;
  onSelect: (appointment: Appointment) => void;
  onStatusChange: (appointment: Appointment, nextStatus: AppointmentStatus) => void;
  onReschedule: (appointment: Appointment) => void;
  busy: boolean;
}) {
  const [swiped, setSwiped] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const primary = getPrimaryAction(apt);

  return (
    <div className="relative overflow-visible transition-colors duration-150 hover:bg-[#122D28]/75">
      {/* Mobile swipe action tray (hidden from tab order when closed) */}
      <div
        aria-hidden={!swiped}
        className={`md:hidden absolute inset-y-0 right-0 flex items-stretch bg-[#071412] border-l border-[#1A3933] transition-opacity duration-150 ${
          swiped ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          tabIndex={swiped ? 0 : -1}
          disabled={busy}
          onClick={() => {
            setSwiped(false);
            onStatusChange(apt, 'confirmed');
          }}
          className="px-3 text-[12px] font-medium text-[#D1FAE5] bg-[#0F766E] min-w-[68px]"
        >
          Confirm
        </button>
        <button
          type="button"
          tabIndex={swiped ? 0 : -1}
          disabled={busy}
          onClick={() => {
            setSwiped(false);
            onReschedule(apt);
          }}
          className="px-3 text-[12px] font-medium text-[#FCD34D] bg-[#33230E] min-w-[68px]"
        >
          Move
        </button>
        <button
          type="button"
          tabIndex={swiped ? 0 : -1}
          disabled={busy}
          onClick={() => {
            setSwiped(false);
            onStatusChange(apt, 'no_show');
          }}
          className="px-3 text-[12px] font-medium text-[#FCA5A5] bg-[#381417] min-w-[68px]"
        >
          No-show
        </button>
        <button
          type="button"
          tabIndex={swiped ? 0 : -1}
          disabled={busy}
          onClick={() => {
            setSwiped(false);
            onStatusChange(apt, 'attended');
          }}
          className="px-3 text-[12px] font-medium text-[#071412] bg-[#D1FAE5] min-w-[68px]"
        >
          Attended
        </button>
      </div>

      {/* Foreground row */}
      <div
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
          touchStartX.current = null;
          if (dx < -48) setSwiped(true);
          else if (dx > 36) setSwiped(false);
        }}
        style={{
          transform: swiped ? 'translateX(-272px)' : 'translateX(0)',
        }}
        className="relative z-10 bg-transparent transition-transform duration-200 ease-out px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-2.5"
      >
        <button
          type="button"
          onClick={() => {
            if (swiped) {
              setSwiped(false);
              return;
            }
            onSelect(apt);
          }}
          className="flex-1 min-w-0 flex items-start sm:items-center gap-3.5 text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5EEAD4] rounded-[6px]"
        >
          {/* Monospace tabular time column */}
          <div className="w-[66px] shrink-0 pt-0.5 sm:pt-0">
            <div className="font-mono tabular-nums text-[15px] font-semibold text-[#FAF8F5] tracking-tight">
              {apt.startTime}
            </div>
            <div className="font-mono tabular-nums text-[11px] text-[#78938C] mt-0.5">
              {apt.durationMinutes} min
            </div>
          </div>

          {/* Appointment detail */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] font-semibold text-[#FAF8F5] group-hover:text-[#A7F3D0] transition-colors truncate">
                {apt.patientName}
              </span>
              <StatusPill status={apt.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#9DB5AF] mt-0.5">
              <span className="truncate">{apt.serviceName}</span>
              <span aria-hidden="true" className="text-[#4B6B64]">·</span>
              <span className="truncate">{apt.providerName}</span>
              {apt.depositAmountCents && apt.depositAmountCents > 0 ? (
                <>
                  <span aria-hidden="true" className="text-[#4B6B64]">·</span>
                  <span
                    className={`font-mono tabular-nums text-[12px] ${
                      apt.depositPaid ? 'text-[#A7F3D0]' : 'text-[#FCD34D]'
                    }`}
                  >
                    {apt.depositPaid
                      ? `Deposit ${formatCurrency(apt.depositAmountCents)} paid`
                      : `Deposit ${formatCurrency(apt.depositAmountCents)} due`}
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <ChevronRight
            className="w-4 h-4 text-[#53736C] group-hover:text-[#FAF8F5] group-hover:translate-x-0.5 transition-all shrink-0 hidden sm:block"
            aria-hidden="true"
          />
        </button>

        {/* Single primary action + discreet secondary menu */}
        <div className="flex items-center gap-2 sm:pl-2 shrink-0 relative">
          {primary && (
            <Button
              size="sm"
              tone="dark"
              variant={primary.nextStatus === 'confirmed' ? 'primary' : 'mint'}
              disabled={busy}
              onClick={() => onStatusChange(apt, primary.nextStatus)}
            >
              {primary.label}
            </Button>
          )}
          <button
            type="button"
            aria-label={`More actions for ${apt.patientName}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="rw-press min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[8px] border border-[#1E4039] bg-[#071412]/90 text-[#9DB5AF] hover:text-[#FAF8F5] hover:border-[#2C5B52] cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, scale: 0.94, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -4 }}
                transition={RW_SPRING_SNAPPY}
                onMouseLeave={() => setMenuOpen(false)}
                className="absolute right-0 top-11 z-30 w-44 rounded-[10px] border border-[#244E46] rw-glass-dark p-1"
              >
                {apt.status !== 'confirmed' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onStatusChange(apt, 'confirmed');
                    }}
                    className="w-full text-left px-3 py-2 text-[13px] text-[#FAF8F5] hover:bg-[#163630] rounded-[6px] cursor-pointer transition-colors"
                  >
                    Confirm
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onReschedule(apt);
                  }}
                  className="w-full text-left px-3 py-2 text-[13px] text-[#FAF8F5] hover:bg-[#163630] rounded-[6px] cursor-pointer inline-flex items-center gap-2 transition-colors"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-[#9DB5AF]" />
                  Reschedule
                </button>
                {apt.status !== 'attended' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onStatusChange(apt, 'attended');
                    }}
                    className="w-full text-left px-3 py-2 text-[13px] text-[#A7F3D0] hover:bg-[#163630] rounded-[6px] cursor-pointer transition-colors"
                  >
                    Mark attended
                  </button>
                )}
                {apt.status !== 'no_show' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onStatusChange(apt, 'no_show');
                    }}
                    className="w-full text-left px-3 py-2 text-[13px] text-[#FCA5A5] hover:bg-[#381417] rounded-[6px] cursor-pointer transition-colors"
                  >
                    Mark no-show
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export function Timeline({
  appointments,
  onSelect,
  onStatusChange,
  onReschedule,
  busyId = null,
}: TimelineProps) {
  return (
    <div className="rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim divide-y divide-[#15302B] overflow-visible">
      {appointments.map((apt) => (
        <TimelineRow
          key={apt.id}
          apt={apt}
          onSelect={onSelect}
          onStatusChange={onStatusChange}
          onReschedule={onReschedule}
          busy={busyId === apt.id}
        />
      ))}
    </div>
  );
}
