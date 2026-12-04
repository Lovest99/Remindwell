import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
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
  Wallet,
  ShieldCheck,
  Building2,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { remindwellApi } from '../packages/core/api-client/remindwell';
import type { Branch, Tenant } from '../packages/core/schemas/remindwell';
import { useToast } from '../packages/ui';

const DESKTOP_NAV_ITEMS = [
  { to: '/app', label: 'Today', icon: CalendarCheck2, end: true },
  { to: '/app/appointments', label: 'Appointments', icon: CalendarDays, end: false },
  { to: '/app/patients', label: 'Patients', icon: Users, end: false },
  { to: '/app/payments', label: 'Payments', icon: Wallet, end: false },
  { to: '/app/reports', label: 'Reports', icon: BarChart3, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
];

const MOBILE_NAV_ITEMS = [
  { to: '/app', label: 'Today', icon: CalendarCheck2, end: true },
  { to: '/app/appointments', label: 'Visits', icon: CalendarDays, end: false },
  { to: '/app/payments', label: 'Payments', icon: Wallet, end: false },
  { to: '/app/patients', label: 'Patients', icon: Users, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
];

function RemindwellMark({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-xl';
  return (
    <span
      className={`${dim} bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white inline-flex items-center justify-center shrink-0 shadow-xs`}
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
  const location = useLocation();
  const { showToast } = useToast();
  const [branch, setBranch] = useState<Branch | null>(null);
  const [activeTenant, setActiveTenant] = useState<Tenant | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [copied, setCopied] = useState(false);

  const loadContext = useCallback(async () => {
    const ctx = await remindwellApi.getTenantContext();
    setActiveTenant(ctx.activeTenant);
    setTenants(ctx.tenants);
    setBranch(ctx.branch);
    document.documentElement.style.setProperty('--brand-primary', ctx.branch.brandColor);
  }, []);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const handleSwitchTenant = async (tenantId: string) => {
    if (!tenantId || tenantId === activeTenant?.id) return;
    try {
      const switched = await remindwellApi.setActiveTenant(tenantId);
      await loadContext();
      showToast(`Switched workspace to ${switched.orgName}`, 'success');
    } catch {
      showToast('Unable to switch clinic workspace', 'error');
    }
  };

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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-slate-100/60 text-slate-900 flex flex-col md:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 bg-white border-r border-slate-200/90 sticky top-0 h-screen no-print">
        {/* Brand */}
        <div className="px-4 h-15 flex items-center justify-between border-b border-slate-200/80">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-slate-900 font-bold tracking-tight text-base whitespace-nowrap shrink-0"
          >
            <RemindwellMark />
            <span>Remindwell</span>
          </Link>
          <Link
            to="/superadmin"
            title="Super Admin Console"
            className="h-8 px-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
            <span>Admin</span>
          </Link>
        </div>

        {/* Multi-Tenant Workspace Switcher */}
        <div className="px-3 pt-3 pb-2 border-b border-slate-100">
          <label htmlFor="desktop-tenant-switcher" className="sr-only">
            Switch clinic tenant
          </label>
          <div className="relative">
            <span
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-lg flex items-center justify-center text-white text-[10px] font-bold shadow-2xs"
              style={{ backgroundColor: activeTenant?.brandColor ?? '#0f766e' }}
            >
              <Building2 className="h-3.5 w-3.5" />
            </span>
            <select
              id="desktop-tenant-switcher"
              value={activeTenant?.id ?? ''}
              onChange={(e) => handleSwitchTenant(e.target.value)}
              className="w-full min-h-[40px] pl-10 pr-8 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100/70 text-xs font-semibold text-slate-900 appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 transition-colors truncate"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.orgName}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
          </div>
          {activeTenant && (
            <div className="mt-1.5 px-1 flex items-center justify-between text-[11px] text-slate-500">
              <span className="truncate">{activeTenant.city}</span>
              <span className="font-mono uppercase text-[10px] font-semibold text-teal-800">
                {activeTenant.plan}
              </span>
            </div>
          )}
        </div>

        {/* Primary Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {DESKTOP_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 min-h-[40px] rounded-xl text-sm transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-gradient-to-r from-teal-50 via-teal-50/80 to-emerald-50/40 text-teal-950 font-semibold border border-teal-200/70 shadow-2xs'
                    : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 ${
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
        <div className="p-3 border-t border-slate-200/80 bg-gradient-to-b from-slate-50/60 to-slate-100/50 space-y-2">
          <div className="px-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate">
                {branch?.name ?? 'Clinic workspace'}
              </p>
              <p className="text-[11px] text-slate-500 font-mono truncate">
                /book/{branch?.slug ?? 'avondale-main'}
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
          <div className="space-y-0.5 pt-0.5">
            <Link
              to={`/book/${branch?.slug ?? 'avondale-main'}`}
              className="flex items-center justify-between gap-2 px-2.5 min-h-[34px] rounded-lg text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
            >
              <span className="truncate">Public booking page</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </Link>
            <Link
              to="/c/tok_demo_booked"
              className="flex items-center justify-between gap-2 px-2.5 min-h-[34px] rounded-lg text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
            >
              <span className="truncate">Patient confirm preview</span>
              <Link2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </Link>
            <Link
              to="/"
              className="flex items-center justify-between gap-2 px-2.5 min-h-[34px] rounded-lg text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900 transition-colors"
            >
              <span className="truncate">Landing page</span>
              <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar (compact, non-sticky) */}
      <header className="md:hidden bg-white border-b border-slate-200/90 px-3 py-2 flex items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link to="/" aria-label="Remindwell Home" className="shrink-0">
            <RemindwellMark size="sm" />
          </Link>
          <div className="relative min-w-0 flex-1 max-w-[195px]">
            <label htmlFor="mobile-tenant-switcher" className="sr-only">
              Switch clinic
            </label>
            <select
              id="mobile-tenant-switcher"
              value={activeTenant?.id ?? ''}
              onChange={(e) => handleSwitchTenant(e.target.value)}
              className="w-full min-h-[36px] pl-2.5 pr-7 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 appearance-none truncate"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.orgName}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <Link
            to="/app/reports"
            aria-label="Reports"
            title="Reports"
            className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/superadmin"
            aria-label="Super Admin Console"
            title="Super Admin"
            className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-teal-700 hover:bg-teal-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleCopyBookingLink}
            aria-label="Copy booking page link"
            className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100/80 whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Share'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area — key={activeTenant?.id} ensures instant reload on tenant switch */}
      <main id="main-content" className="flex-1 min-w-0 pb-22 md:pb-10">
        <div
          key={`${activeTenant?.id ?? 'default'}-${location.pathname}`}
          className="max-w-[1280px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 animate-page-in"
        >
          <Outlet key={activeTenant?.id ?? 'default'} />
        </div>
      </main>

      {/* Mobile Fixed Bottom Nav (zero horizontal scroll, frosted, 44px+ targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {MOBILE_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center gap-1 min-h-[44px] text-[10px] tracking-tight transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${
                  isActive ? 'text-teal-800 font-semibold' : 'text-slate-500 font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-indicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500"
                    />
                  )}
                  <Icon
                    className={`h-[19px] w-[19px] ${
                      isActive ? 'text-teal-700 stroke-[2.25]' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[66px]">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
