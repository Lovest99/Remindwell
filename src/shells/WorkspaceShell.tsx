import React, { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarDays,
  Clock,
  Command,
  PanelRight,
  Settings,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { FlatCheck } from '../packages/ui';
import { RW_QUICK_TRANSITION, RW_SPRING_SNAPPY } from '../packages/ui/motion';
import { WorkspaceProvider, useWorkspace } from './WorkspaceContext';
import { AssistantRail } from '../components/workspace/AssistantRail';
import { CommandPalette } from '../components/workspace/CommandPalette';
import type { WorkspaceRole } from '../packages/core/assistant/engine';

const NAV_ITEMS = [
  { to: '/app', label: 'Today', icon: Clock, end: true },
  { to: '/app/appointments', label: 'Appointments', icon: CalendarDays, end: false },
  { to: '/app/patients', label: 'Patients', icon: Users, end: false },
  { to: '/app/reports', label: 'Reports', icon: BarChart3, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
] as const;

const ROLE_OPTIONS: Array<{ value: WorkspaceRole; label: string }> = [
  { value: 'reception', label: '07:50 · Reception' },
  { value: 'clinician', label: '11:20 · Clinician' },
  { value: 'owner', label: 'Month-end · Owner' },
];

function WorkspaceShellInner() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    branch,
    tenants,
    activeTenantId,
    switchTenant,
    roleMode,
    setRoleMode,
    activeProposalCount,
    setCommandOpen,
    setAssistantOpen,
    ambientLine,
  } = useWorkspace();

  const longPressTimer = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAssistantOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandOpen, setAssistantOpen]);

  const startMobileLongPress = () => {
    longPressTimer.current = window.setTimeout(() => {
      setCommandOpen(true);
    }, 450);
  };

  const cancelMobileLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  return (
    <div className="dark min-h-screen studio-dark-wash text-[#FAF8F5] flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to clinic workspace
      </a>

      {/* Top single-line ambient frosted glass status strip */}
      <header className="sticky top-0 z-40 h-[50px] border-b border-[#1E4039] rw-glass-dark px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/"
            aria-label="Remindwell marketing home"
            className="rw-press rw-gloss-btn inline-flex items-center justify-center w-8 h-8 rounded-[8px] bg-gradient-to-b from-[#138A80] to-[#0F766E] border border-[#22A89C] text-[#FAF8F5] shrink-0"
          >
            <FlatCheck size={16} strokeWidth={2.75} />
          </Link>

          {tenants.length > 1 ? (
            <div className="hidden sm:block">
              <label htmlFor="rw-branch-select" className="sr-only">
                Active clinic branch
              </label>
              <select
                id="rw-branch-select"
                value={activeTenantId}
                onChange={(e) => void switchTenant(e.target.value)}
                className="rounded-[6px] border border-[#1E4039] bg-[#0C1E1B]/90 text-[13px] font-medium text-[#FAF8F5] px-2.5 py-1 focus:outline-none focus:border-[#5EEAD4] cursor-pointer max-w-[190px] truncate"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.orgName}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span className="hidden sm:inline text-[13px] font-semibold text-[#FAF8F5] truncate">
              {branch?.name ?? 'Remindwell'}
            </span>
          )}

          {/* Ambient tomorrow pulse — clickable, zero modals */}
          <button
            type="button"
            onClick={() => navigate('/app/appointments?status=booked')}
            className="text-left font-mono tabular-nums text-[12px] text-[#9DB5AF] hover:text-[#FAF8F5] truncate cursor-pointer transition-colors"
            title="Click to inspect unconfirmed appointments"
          >
            <span className="text-[#5EEAD4]">Tomorrow:</span>{' '}
            {ambientLine.tomorrowBooked} booked ·{' '}
            <span
              className={
                ambientLine.tomorrowUnconfirmed > 0
                  ? 'text-[#FCD34D]'
                  : 'text-[#A7F3D0]'
              }
            >
              {ambientLine.tomorrowUnconfirmed} unconfirmed
            </span>
            <span className="hidden md:inline">
              {' '}
              · {ambientLine.backfillAvailable} backfill available
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:block">
            <label htmlFor="rw-role-mode" className="sr-only">
              Adaptive workspace view
            </label>
            <select
              id="rw-role-mode"
              value={roleMode}
              onChange={(e) => setRoleMode(e.target.value as WorkspaceRole)}
              className="rounded-[6px] border border-[#1E4039] bg-[#0C1E1B]/90 font-mono text-[12px] text-[#C5DAD5] px-2.5 py-1 focus:outline-none focus:border-[#5EEAD4] cursor-pointer"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open command palette"
            className="rw-press min-h-[34px] rounded-[8px] border border-[#1E4039] bg-[#0C1E1B]/90 px-2.5 py-1 inline-flex items-center gap-1.5 text-[12px] text-[#9DB5AF] hover:text-[#FAF8F5] hover:border-[#2C5B52] cursor-pointer shadow-[inset_0_1px_0_rgba(167,243,208,0.08)]"
          >
            <Command className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline font-mono">⌘K</span>
          </button>

          <button
            type="button"
            onClick={() => setAssistantOpen((o) => !o)}
            aria-label="Toggle assistant proposals"
            className="xl:hidden rw-press min-h-[34px] rounded-[8px] border border-[#1E4039] bg-[#0C1E1B]/90 px-2.5 py-1 inline-flex items-center gap-1.5 text-[12px] text-[#A7F3D0] hover:bg-[#14302B] cursor-pointer shadow-[inset_0_1px_0_rgba(167,243,208,0.08)]"
          >
            <PanelRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-mono tabular-nums">{activeProposalCount}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-w-0">
        {/* Left narrow glossy icon rail */}
        <aside
          aria-label="Workspace navigation"
          className="hidden md:flex group flex-col w-[58px] hover:w-[208px] focus-within:w-[208px] transition-[width] duration-150 ease-out shrink-0 border-r border-[#1E4039] bg-[#091916]/95 backdrop-blur-md sticky top-[50px] h-[calc(100vh-50px)] overflow-hidden z-30"
        >
          <nav className="flex-1 py-3 px-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 h-[40px] px-2.5 rounded-[8px] text-[14px] font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-[#FAF8F5]'
                        : 'text-[#9DB5AF] hover:bg-[#122B27]/80 hover:text-[#FAF8F5]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="ws-desktop-nav"
                          transition={RW_SPRING_SNAPPY}
                          className="absolute inset-0 rounded-[8px] bg-gradient-to-b from-[#138A80] to-[#0F766E] border border-[#22A89C] rw-gloss-btn"
                          aria-hidden="true"
                        />
                      )}
                      <Icon className="relative z-10 w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                      <span className="relative z-10 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150">
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="p-2 border-t border-[#1A3933]">
            {branch && (
              <Link
                to={`/book/${branch.slug}`}
                className="flex items-center gap-3 h-[38px] px-2.5 rounded-[8px] text-[12px] text-[#78938C] hover:bg-[#122B27] hover:text-[#A7F3D0] whitespace-nowrap transition-colors"
              >
                <span className="font-mono text-[11px] font-semibold w-[18px] text-center shrink-0">
                  ↗
                </span>
                <span className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150">
                  Booking page
                </span>
              </Link>
            )}
          </div>
        </aside>

        {/* Main workspace canvas */}
        <main
          id="main-content"
          className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 pb-24 md:pb-8 max-w-[1060px] mx-auto w-full"
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0.78, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={RW_QUICK_TRANSITION}
          >
            <Outlet />
          </motion.div>
        </main>

        {/* Right persistent Assistant Rail */}
        <AssistantRail />
      </div>

      {/* Mobile bottom frosted tab bar */}
      <nav
        aria-label="Mobile workspace navigation"
        onTouchStart={startMobileLongPress}
        onTouchEnd={cancelMobileLongPress}
        onTouchMove={cancelMobileLongPress}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#1E4039] rw-glass-dark grid grid-cols-5 pb-safe"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative min-h-[56px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium px-1 transition-colors ${
                  isActive ? 'text-[#5EEAD4]' : 'text-[#78938C]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="ws-mobile-nav"
                      transition={RW_SPRING_SNAPPY}
                      className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-[#5EEAD4]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                  <span className="truncate max-w-full">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <CommandPalette />
    </div>
  );
}

export function WorkspaceShell() {
  return (
    <WorkspaceProvider>
      <WorkspaceShellInner />
    </WorkspaceProvider>
  );
}
