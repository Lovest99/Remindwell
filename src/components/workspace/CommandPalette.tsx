import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowRight, CornerDownLeft, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useWorkspace } from '../../shells/WorkspaceContext';
import {
  parseNaturalLanguageCommand,
  type NaturalLanguageAction,
} from '../../packages/core/assistant/engine';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import { useToast } from '../../packages/ui';
import {
  RW_MODAL_VARIANTS,
  RW_OVERLAY_VARIANTS,
  RW_SPRING_SNAPPY,
} from '../../packages/ui/motion';

const EXAMPLE_PROMPTS = [
  'move Mrs Moyo to Thursday 2pm',
  "who hasn't confirmed",
  "show me last month's no-shows",
  'fill empty slot',
];

export function CommandPalette() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const {
    commandOpen,
    setCommandOpen,
    allUpcomingAppointments,
    patients,
    providers,
    services,
    setRoleMode,
    refreshWorkspace,
  } = useWorkspace();

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [runningId, setRunningId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();

  const actions = useMemo(
    () =>
      parseNaturalLanguageCommand(query, {
        appointments: allUpcomingAppointments,
        patients,
        providers,
        services,
      }),
    [query, allUpcomingAppointments, patients, providers, services]
  );

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, commandOpen]);

  useEffect(() => {
    if (commandOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [commandOpen]);

  const executeAction = async (action: NaturalLanguageAction) => {
    setRunningId(action.id);
    try {
      if (
        action.kind === 'reschedule' &&
        action.payload?.appointmentId &&
        action.payload?.date &&
        action.payload?.startTime
      ) {
        const original = allUpcomingAppointments.find(
          (a) => a.id === action.payload?.appointmentId
        );
        await remindwellApi.rescheduleAppointment(
          action.payload.appointmentId,
          action.payload.date,
          action.payload.startTime
        );
        await refreshWorkspace();
        setCommandOpen(false);
        showToast(action.label, 'success', {
          onUndo: original
            ? async () => {
                await remindwellApi.rescheduleAppointment(
                  original.id,
                  original.date,
                  original.startTime
                );
                await refreshWorkspace();
              }
            : undefined,
        });
        return;
      }

      if (action.kind === 'send_reminders') {
        const targets = allUpcomingAppointments.filter((a) => a.status === 'booked');
        await Promise.all(
          targets.map((a) => remindwellApi.resendConfirmLink(a.id))
        );
        await refreshWorkspace();
        setCommandOpen(false);
        showToast(`Sent reminders to ${targets.length} unconfirmed patients.`, 'success');
        return;
      }

      if (
        action.kind === 'backfill_slot' &&
        action.payload?.sourceAppointmentId &&
        action.payload?.patientId
      ) {
        const created = await remindwellApi.backfillSlot({
          sourceAppointmentId: action.payload.sourceAppointmentId,
          patientId: action.payload.patientId,
        });
        await refreshWorkspace();
        setCommandOpen(false);
        showToast('Empty slot filled from waitlist.', 'success', {
          onUndo: async () => {
            await remindwellApi.updateAppointmentStatus(created.id, 'cancelled');
            await refreshWorkspace();
          },
        });
        return;
      }

      if (action.kind === 'switch_role' && action.payload?.role) {
        setRoleMode(action.payload.role);
        setCommandOpen(false);
        navigate('/app');
        showToast(`Workspace adapted to ${action.payload.role} view.`, 'info');
        return;
      }

      if (action.payload?.route) {
        setCommandOpen(false);
        navigate(action.payload.route);
      }
    } catch {
      showToast('Could not run that action. Please retry.', 'error');
    } finally {
      setRunningId(null);
    }
  };

  return (
    <AnimatePresence>
      {commandOpen && (
        <motion.div
          key="cmd-backdrop"
          variants={RW_OVERLAY_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-[65] flex items-start justify-center px-4 pt-16 sm:pt-24 bg-[#040D0B]/70 backdrop-blur-[8px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCommandOpen(false);
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelId}
            variants={RW_MODAL_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-[580px] rounded-[14px] border border-[#244E46] rw-glass-dark text-[#FAF8F5] overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#1E4039]">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  id={labelId}
                  htmlFor="rw-command-input"
                  className="font-mono text-[11px] uppercase tracking-wider text-[#78938C]"
                >
                  Command · Natural language actions
                </label>
                <button
                  type="button"
                  onClick={() => setCommandOpen(false)}
                  aria-label="Close command palette"
                  className="rw-press p-1 rounded-[6px] text-[#78938C] hover:text-[#FAF8F5] hover:bg-[#163630] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2.5">
                <Search className="w-4 h-4 text-[#5EEAD4] shrink-0" aria-hidden="true" />
                <input
                  ref={inputRef}
                  id="rw-command-input"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setCommandOpen(false);
                    } else if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSelectedIdx((i) => Math.min(i + 1, actions.length - 1));
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setSelectedIdx((i) => Math.max(i - 1, 0));
                    } else if (e.key === 'Enter' && actions[selectedIdx]) {
                      e.preventDefault();
                      void executeAction(actions[selectedIdx]);
                    }
                  }}
                  placeholder='Try "move Mrs Moyo to Thursday 2pm" or "who hasn&#39;t confirmed"'
                  className="w-full bg-transparent text-[15px] text-[#FAF8F5] placeholder:text-[#5F7A73] focus:outline-none py-1"
                />
              </div>
            </div>

            {!query && (
              <div className="px-4 py-2.5 border-b border-[#15302B] bg-[#071412]/55 flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setQuery(prompt)}
                    className="rw-press rounded-[6px] border border-[#1E4039] bg-[#0C1E1B]/90 px-2.5 py-1 text-[12px] text-[#9DB5AF] hover:text-[#FAF8F5] hover:border-[#2C5B52] cursor-pointer transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <ul role="listbox" aria-label="Matching actions" className="max-h-[340px] overflow-y-auto p-2 space-y-1">
              {actions.map((action, idx) => {
                const active = idx === selectedIdx;
                const running = runningId === action.id;
                return (
                  <li key={action.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      disabled={running}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => void executeAction(action)}
                      className={`relative w-full rounded-[9px] px-3 py-2.5 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active ? 'text-[#FAF8F5]' : 'text-[#C5DAD5]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="cmd-active-row"
                          transition={RW_SPRING_SNAPPY}
                          className="absolute inset-0 rounded-[9px] bg-[#14332D]/95 border border-[#245249] shadow-[inset_0_1px_0_rgba(167,243,208,0.12)]"
                          aria-hidden="true"
                        />
                      )}
                      <div className="relative z-10 min-w-0">
                        <div className="text-[14px] font-medium truncate">
                          {action.label}
                        </div>
                        <div className="text-[12px] text-[#78938C] truncate mt-0.5">
                          {action.detail}
                        </div>
                      </div>
                      <span className="relative z-10 inline-flex items-center gap-1 text-[12px] font-mono text-[#A7F3D0] shrink-0">
                        {running ? (
                          'Running…'
                        ) : active ? (
                          <>
                            Run
                            <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                          </>
                        ) : (
                          <ArrowRight className="w-3.5 h-3.5 text-[#5F7A73]" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="px-4 py-2 border-t border-[#1E4039] bg-[#071412]/70 flex items-center justify-between text-[11px] font-mono text-[#78938C]">
              <span>↑↓ select · ↵ run action · esc close</span>
              <span>Every change can be undone</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
