import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  CalendarCheck2,
  CalendarDays,
  Users,
  BarChart3,
  Settings,
  ExternalLink,
  Link2,
  Copy,
  Check,
} from 'lucide-react';
import { remindwellApi } from '../packages/core/api-client/remindwell';
import type { Branch } from '../packages/core/schemas/remindwell';
import { useToast } from '../packages/ui';

const NAV_ITEMS = [
  { to: '/app', label: 'Today', icon: CalendarCheck2, end: true },
  { to: '/app/appointments', label: 'Appointments', icon: CalendarDays, end: false },
  { to: '/app/patients', label: 'Patients', icon: Users, end: false },
  { to: '/app/reports', label: 'Reports', icon: BarChart3, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
];

function RemindwellMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-6 w-6 rounded-md' : 'h-8 w-8 rounded-xl';
  return (
    <span
      className={`${dim} bg-slate-900 text-white inline-flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'}
      >
        <rect
          x="3"
          y="4.5"
          width="14"
          height="12.5"
          rx="2.5"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M6.5 3v2.5M13.5 3v2.5M7 11.2l2 2 4-4.2"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function DashboardShell() {
  const { showToast } = useToast();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    remindwellApi.getBranch().then((b) => {
      if (!active) return;
      setBranch(b);
      document.documentElement.style.setProperty('--brand-primary', b.brandColor);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyBookingLink = async () => {
    const url = `${window.location.origin}/book/${branch?.slug ?? 'avondale-main'}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast('Public booking link copied', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy failed — open the booking page directly', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 bg-white border-r border-slate-200/90 sticky top-0 h-screen no-print">
        <div className="px-5 h-16 flex items-center border-b border-slate-200/80">
          <Link
            to="/app"
            className="flex items-center gap-2.5 text-slate-900 font-bold tracking-tight text-lg whitespace-nowrap shrink-0"
          >
            <RemindwellMark />
            <span>Remindwell</span>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 min-h-[42px] rounded-xl text-sm transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50/80 text-teal-950 font-semibold'
                    : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      isActive ? 'text-teal-700' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Branch & Public Patient Links Footer */}
        <div className="p-3.5 border-t border-slate-200/80 bg-slate-50/50 space-y-2">
          <div className="px-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate">
                {branch?.name ?? 'Clinic workspace'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {branch?.timezone ?? 'Africa/Harare'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyBookingLink}
              title="Copy public booking link"
              aria-label="Copy public booking link"
              className="h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          <div className="space-y-0.5 pt-1">
            <Link
              to={`/book/${branch?.slug ?? 'avondale-main'}`}
              className="flex items-center justify-between gap-2 px-2.5 min-h-[36px] rounded-lg text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
            >
              <span className="truncate">Public booking page</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </Link>
            <Link
              to="/c/tok_demo_booked"
              className="flex items-center justify-between gap-2 px-2.5 min-h-[36px] rounded-lg text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
            >
              <span className="truncate">Patient confirm preview</span>
              <Link2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar (non-sticky so fixed chrome stays <=10% viewport height) */}
      <header className="md:hidden h-12 bg-white border-b border-slate-200/90 px-4 flex items-center justify-between gap-3 no-print">
        <Link
          to="/app"
          className="flex items-center gap-2 font-bold tracking-tight text-[15px] text-slate-900 whitespace-nowrap shrink-0"
        >
          <RemindwellMark size="sm" />
          <span>Remindwell</span>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopyBookingLink}
            aria-label="Copy booking page link"
            className="min-h-[44px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? 'Copied' : 'Share'}</span>
          </button>
          <Link
            to={`/book/${branch?.slug ?? 'avondale-main'}`}
            className="min-h-[44px] px-2 inline-flex items-center gap-1 text-xs font-medium text-teal-800 whitespace-nowrap"
          >
            <span>Book</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-20 md:pb-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          <Outlet />
        </div>
      </main>

      {/* Mobile Fixed Bottom Nav (frosted, active indicator, safe-area compliant) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] tracking-tight transition-colors active:scale-95 ${
                  isActive ? 'text-teal-800 font-semibold' : 'text-slate-500 font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-7 rounded-full bg-teal-700"
                    />
                  )}
                  <Icon
                    className={`h-[20px] w-[20px] ${
                      isActive ? 'text-teal-700 stroke-[2.25]' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[68px]">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
