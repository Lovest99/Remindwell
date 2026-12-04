import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Building2,
  Plus,
  ArrowUpRight,
  Search,
  Shield,
  CreditCard,
  TrendingUp,
  PauseCircle,
  PlayCircle,
  Trash2,
  ExternalLink,
  Home,
  CheckCircle2,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type {
  DischubPaymentMethod,
  PlatformDischubPolicy,
  SuperAdminOverview,
  Tenant,
  TenantPlan,
} from '../../packages/core/schemas/remindwell';
import {
  formatCurrency,
  formatRelativeTimestamp,
  formatShortDate,
  slugify,
} from '../../packages/core/utils/format';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  Dialog,
  DISCHUB_METHODS,
  DischubLogo,
  Drawer,
  PaymentMethodLogo,
  SelectInput,
  Skeleton,
  TextInput,
  ToggleSwitch,
  useToast,
} from '../../packages/ui';

type AdminTab = 'tenants' | 'gateway' | 'analytics';

const BRAND_SWATCHES = ['#0f766e', '#1d4ed8', '#3730a3', '#be123c', '#047857', '#b45309'];

const TOOLTIP_STYLE = {
  borderRadius: 12,
  border: '1px solid #e2e8f0',
  boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.08)',
  fontSize: 12,
};

export function SuperAdminPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('tenants');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<SuperAdminOverview | null>(null);

  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<TenantPlan | 'all'>('all');

  // Create Tenant Drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [newTenant, setNewTenant] = useState({
    orgName: '',
    slug: '',
    city: 'Harare',
    address: '',
    phone: '+263 24 233 0000',
    ownerName: '',
    ownerEmail: '',
    plan: 'growth' as TenantPlan,
    brandColor: '#0f766e',
    dischubEnabled: true,
  });

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Tenant | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Platform Dischub Policy form
  const [policyDraft, setPolicyDraft] = useState<PlatformDischubPolicy | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await remindwellApi.getSuperAdminOverview();
      setOverview(data);
      setPolicyDraft(data.policy);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const filteredTenants = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    return overview.tenants.filter((t) => {
      if (planFilter !== 'all' && t.plan !== planFilter) return false;
      if (!q) return true;
      return (
        t.orgName.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.ownerName.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q)
      );
    });
  }, [overview, search, planFilter]);

  const handleEnterTenant = async (tenant: Tenant) => {
    await remindwellApi.setActiveTenant(tenant.id);
    showToast(`Switched into ${tenant.orgName}`, 'success');
    navigate('/app');
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTenant.orgName.trim().length < 2) {
      setCreateError('Organization name is required.');
      return;
    }
    if (newTenant.ownerName.trim().length < 2 || !newTenant.ownerEmail.includes('@')) {
      setCreateError('Valid owner name and email are required.');
      return;
    }
    setCreateError('');
    setCreating(true);
    try {
      const created = await remindwellApi.createTenant(newTenant);
      showToast(`Provisioned tenant: ${created.orgName}`, 'success');
      setCreateOpen(false);
      setNewTenant({
        orgName: '',
        slug: '',
        city: 'Harare',
        address: '',
        phone: '+263 24 233 0000',
        ownerName: '',
        ownerEmail: '',
        plan: 'growth',
        brandColor: '#0f766e',
        dischubEnabled: true,
      });
      await loadOverview();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create tenant.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleSuspend = async (tenant: Tenant) => {
    const nextStatus = tenant.status === 'suspended' ? 'active' : 'suspended';
    await remindwellApi.updateTenant(tenant.id, { status: nextStatus });
    showToast(
      `${tenant.orgName} ${nextStatus === 'suspended' ? 'suspended' : 'reactivated'}`,
      'info'
    );
    loadOverview();
  };

  const handleChangePlan = async (tenant: Tenant, plan: TenantPlan) => {
    await remindwellApi.updateTenant(tenant.id, { plan });
    showToast(`${tenant.orgName} updated to ${plan} plan`, 'success');
    loadOverview();
  };

  const handleToggleTenantDischub = async (tenant: Tenant) => {
    await remindwellApi.updateTenant(tenant.id, { dischubEnabled: !tenant.dischubEnabled });
    showToast(
      `Dischub ${!tenant.dischubEnabled ? 'enabled' : 'disabled'} for ${tenant.orgName}`,
      'info'
    );
    loadOverview();
  };

  const handleDeleteTenant = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await remindwellApi.deleteTenant(deleteTarget.id);
      showToast(`Removed tenant ${deleteTarget.orgName}`, 'info');
      setDeleteTarget(null);
      await loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete tenant', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const toggleGlobalMethod = (method: DischubPaymentMethod) => {
    if (!policyDraft) return;
    const exists = policyDraft.globalMethods.includes(method);
    const next = exists
      ? policyDraft.globalMethods.filter((m) => m !== method)
      : [...policyDraft.globalMethods, method];
    if (next.length === 0) {
      showToast('Keep at least one payment method enabled globally', 'error');
      return;
    }
    setPolicyDraft({ ...policyDraft, globalMethods: next });
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!policyDraft) return;
    setSavingPolicy(true);
    try {
      await remindwellApi.updatePlatformPolicy(policyDraft);
      showToast('Global Dischub policy updated', 'success');
      await loadOverview();
    } finally {
      setSavingPolicy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Compact Super Admin Top Header */}
      <header className="bg-gradient-to-r from-slate-950 via-slate-900 to-teal-950 text-white border-b border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-teal-400/15 border border-teal-400/30 text-teal-300 inline-flex items-center justify-center shrink-0">
              <Shield className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-sm font-bold tracking-tight truncate">
                Remindwell Super Admin
              </h1>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Multi-tenant orchestration &amp; Dischub gateway control
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link to="/">
              <button
                type="button"
                className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Landing</span>
              </button>
            </Link>
            <Link to="/app">
              <button
                type="button"
                className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              >
                <span>Active Clinic</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-page-in"
      >
        {/* Top Action Row + Zero-Horizontal-Scroll 3-column TabView */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-200/80 w-full md:w-auto md:min-w-[420px]"
            role="tablist"
            aria-label="Super Admin sections"
          >
            {(
              [
                { key: 'tenants', label: 'Tenants', icon: Building2 },
                { key: 'gateway', label: 'Dischub', icon: CreditCard },
                { key: 'analytics', label: 'Growth', icon: TrendingUp },
              ] as const
            ).map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(key)}
                  className={`relative min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="superadmin-active-tab"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-white shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          <Button variant="brand" onClick={() => setCreateOpen(true)} className="w-full md:w-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Provision New Tenant
          </Button>
        </div>

        {/* Platform KPI Strip */}
        {loading || !overview ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs text-slate-500">Tenants &amp; branches</p>
              <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
                {overview.metrics.activeTenants}/{overview.metrics.totalTenants}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {overview.metrics.totalBranches} clinic branches live
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs text-slate-500">Platform MRR</p>
              <p className="text-xl sm:text-2xl font-bold font-mono text-emerald-700 tabular-nums mt-1">
                {formatCurrency(overview.metrics.monthlyRecurringRevenueCents)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Active subscriptions</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs text-slate-500">Dischub GMV (30d)</p>
              <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
                {formatCurrency(overview.metrics.dischubGmvCents)}
              </p>
              <p className="text-xs text-teal-700 mt-1 tabular-nums">
                {formatCurrency(overview.metrics.dischubFeesCents)} platform fees
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs text-slate-500">Monthly bookings</p>
              <p className="text-xl sm:text-2xl font-bold font-mono text-slate-900 tabular-nums mt-1">
                {overview.metrics.totalPlatformBookings}
              </p>
              <p className="text-xs text-slate-500 mt-1">Across all organizations</p>
            </div>
          </div>
        )}

        {/* TAB 1: TENANTS */}
        {activeTab === 'tenants' && overview && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 shadow-xs">
              <div className="sm:col-span-2 relative">
                <TextInput
                  aria-label="Search clinic organizations, owners, city, or slug"
                  placeholder="Search organizations, owners, city, or slug..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
                <Search
                  className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
              <SelectInput
                aria-label="Filter tenants by subscription plan"
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value as TenantPlan | 'all')}
              >
                <option value="all">All plans</option>
                <option value="starter">Starter ($49/mo)</option>
                <option value="growth">Growth ($129/mo)</option>
                <option value="enterprise">Enterprise ($299/mo)</option>
              </SelectInput>
            </div>

            {/* Tenant Cards (compact grid on mobile, structured list on desktop) */}
            {filteredTenants.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-900">No clinic tenants match your filter</p>
                <p className="text-xs text-slate-500">
                  Adjust your search query or plan filter to view active organizations.
                </p>
                <div className="pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setSearch('');
                      setPlanFilter('all');
                    }}
                  >
                    Reset filters
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {filteredTenants.map((tenant) => {
                  const isCurrent = tenant.id === overview.activeTenantId;
                  return (
                    <div
                      key={tenant.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs hover:border-slate-300 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div
                          className="h-11 w-11 rounded-2xl text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs"
                          style={{ backgroundColor: tenant.brandColor }}
                          aria-hidden="true"
                        >
                          {tenant.orgName
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base font-bold text-slate-900 truncate">
                              {tenant.orgName}
                            </h2>
                            {isCurrent && (
                              <span className="text-[11px] font-semibold text-teal-800">
                                · Current Workspace
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                            <span>{tenant.ownerName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{tenant.city}</span>
                            <span aria-hidden="true">·</span>
                            <Link
                              to={`/book/${tenant.slug}`}
                              className="font-mono text-teal-800 hover:underline inline-flex items-center gap-0.5"
                            >
                              /book/{tenant.slug}
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          </p>
                          <div className="flex items-center gap-2.5 text-xs text-slate-600 flex-wrap pt-0.5">
                            <span
                              className={`font-semibold ${
                                tenant.status === 'active'
                                  ? 'text-emerald-700'
                                  : tenant.status === 'trial'
                                  ? 'text-blue-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {tenant.status.charAt(0).toUpperCase() + tenant.status.slice(1)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatCurrency(tenant.monthlyFeeCents)}/mo
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Dischub {tenant.dischubEnabled ? 'Enabled' : 'Paused'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-400">
                              Joined {formatShortDate(tenant.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Controls */}
                      <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0">
                        <select
                          aria-label={`Plan for ${tenant.orgName}`}
                          value={tenant.plan}
                          onChange={(e) => handleChangePlan(tenant, e.target.value as TenantPlan)}
                          className="min-h-[38px] rounded-xl border border-slate-200 bg-slate-50 hover:border-slate-300 px-2.5 text-xs font-medium text-slate-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                        >
                          <option value="starter">Starter</option>
                          <option value="growth">Growth</option>
                          <option value="enterprise">Enterprise</option>
                        </select>

                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleToggleTenantDischub(tenant)}
                        >
                          Dischub: {tenant.dischubEnabled ? 'On' : 'Off'}
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleSuspend(tenant)}
                          aria-label={
                            tenant.status === 'suspended'
                              ? `Reactivate ${tenant.orgName}`
                              : `Suspend ${tenant.orgName}`
                          }
                          title={tenant.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                        >
                          {tenant.status === 'suspended' ? (
                            <PlayCircle className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                          ) : (
                            <PauseCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                          )}
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(tenant)}
                          aria-label={`Delete ${tenant.orgName}`}
                          className="text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>

                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => handleEnterTenant(tenant)}
                        >
                          Open Desk
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: DISCHUB GLOBAL GATEWAY */}
        {activeTab === 'gateway' && overview && policyDraft && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleSavePolicy}
              className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-5 shadow-xs"
            >
              <div className="space-y-1">
                <DischubLogo className="h-6" />
                <h2 className="text-base font-bold text-slate-900 pt-1">
                  Global Dischub Gateway Policy
                </h2>
                <p className="text-xs text-slate-500">
                  Control available local payment rails and settlement rules across all tenants.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <TextInput
                  label="Platform fee (%)"
                  type="number"
                  step="0.05"
                  min="0"
                  max="10"
                  value={String(policyDraft.platformFeePct)}
                  onChange={(e) =>
                    setPolicyDraft({
                      ...policyDraft,
                      platformFeePct: Number(e.target.value),
                    })
                  }
                />
                <SelectInput
                  label="Default currency"
                  value={policyDraft.defaultCurrency}
                  onChange={(e) =>
                    setPolicyDraft({
                      ...policyDraft,
                      defaultCurrency: e.target.value as 'USD' | 'ZiG',
                    })
                  }
                >
                  <option value="USD">USD ($)</option>
                  <option value="ZiG">ZiG</option>
                </SelectInput>
              </div>

              <SelectInput
                label="Tenant payout settlement window"
                value={policyDraft.autoSettlementWindow}
                onChange={(e) =>
                  setPolicyDraft({
                    ...policyDraft,
                    autoSettlementWindow: e.target.value as PlatformDischubPolicy['autoSettlementWindow'],
                  })
                }
              >
                <option value="instant">Instant mobile settlement</option>
                <option value="t_plus_1">Next business day (T+1)</option>
                <option value="weekly">Weekly batch (Fridays)</option>
              </SelectInput>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-700">
                  Enabled local payment methods
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_DISCHUB_METHOD_IDS.map((methodId) => {
                    const enabled = policyDraft.globalMethods.includes(methodId);
                    return (
                      <button
                        key={methodId}
                        type="button"
                        aria-pressed={enabled}
                        onClick={() => toggleGlobalMethod(methodId)}
                        className={`min-h-[48px] px-2.5 py-2 rounded-xl border flex items-center gap-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                          enabled
                            ? 'border-teal-600 bg-teal-50/50'
                            : 'border-slate-200 bg-white opacity-55 hover:opacity-80'
                        }`}
                      >
                        <PaymentMethodLogo method={methodId} size="sm" />
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {DISCHUB_METHODS[methodId].name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button type="submit" variant="primary" fullWidth loading={savingPolicy}>
                Save Dischub Platform Policy
              </Button>
            </form>

            {/* Cross-tenant Dischub transactions */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-slate-900">
                  Cross-Tenant Dischub Settlement Feed
                </h2>
                <p className="text-xs text-slate-500">
                  Live local payments routed across all clinic organizations
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {overview.recentTransactions.map((tx) => {
                  const statusLabel =
                    tx.status === 'paid'
                      ? 'Settled'
                      : tx.status === 'pending'
                      ? 'Pending'
                      : 'Refunded';
                  return (
                    <div
                      key={tx.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PaymentMethodLogo method={tx.method} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {tx.tenantName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {tx.patientName} · {tx.serviceName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {tx.reference} · {formatRelativeTimestamp(tx.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {formatCurrency(tx.amountCents)}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            tx.status === 'paid'
                              ? 'text-emerald-700'
                              : tx.status === 'pending'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {tx.status === 'paid' ? (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          ) : tx.status === 'pending' ? (
                            <Clock className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          )}
                          {statusLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PLATFORM ANALYTICS */}
        {activeTab === 'analytics' && overview && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-bold text-slate-900">Dischub Payment Volume (USD)</h2>
                <p className="text-xs text-slate-500">Monthly local deposit throughput across tenants</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.monthlyGrowth} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="saGmv" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0f766e" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val) => [`$${val ?? 0}`, 'Dischub Volume']} />
                    <Area type="monotone" dataKey="dischubVolume" stroke="#0f766e" strokeWidth={2.5} fill="url(#saGmv)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-bold text-slate-900">Platform Bookings Volume</h2>
                <p className="text-xs text-slate-500">Monthly appointments across all active clinics</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.monthlyGrowth} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="bookings" name="Bookings" fill="#0f172a" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Provision New Tenant Drawer */}
      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Provision new clinic tenant"
        subtitle="Creates an isolated workspace, booking slug, and Dischub merchant setup"
      >
        <form onSubmit={handleCreateTenant} className="space-y-4">
          <TextInput
            label="Organization / Clinic Name"
            required
            placeholder="e.g. Chisipite Physiotherapy Clinic"
            value={newTenant.orgName}
            onChange={(e) =>
              setNewTenant({
                ...newTenant,
                orgName: e.target.value,
                slug: slugify(e.target.value),
              })
            }
          />
          <TextInput
            label="Public Booking Slug"
            required
            placeholder="chisipite-physio"
            hint={`Public URL: /book/${newTenant.slug || 'clinic-slug'}`}
            value={newTenant.slug}
            onChange={(e) => setNewTenant({ ...newTenant, slug: slugify(e.target.value) })}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextInput
              label="City"
              required
              value={newTenant.city}
              onChange={(e) => setNewTenant({ ...newTenant, city: e.target.value })}
            />
            <TextInput
              label="Clinic Phone"
              value={newTenant.phone}
              onChange={(e) => setNewTenant({ ...newTenant, phone: e.target.value })}
            />
          </div>
          <TextInput
            label="Street Address"
            placeholder="14 Hindhead Ave, Chisipite, Harare"
            value={newTenant.address}
            onChange={(e) => setNewTenant({ ...newTenant, address: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Owner / Lead Doctor"
              required
              placeholder="Dr. Tafadzwa Moyo"
              value={newTenant.ownerName}
              onChange={(e) => setNewTenant({ ...newTenant, ownerName: e.target.value })}
            />
            <TextInput
              label="Owner Email"
              type="email"
              required
              placeholder="owner@clinic.co.zw"
              value={newTenant.ownerEmail}
              onChange={(e) => setNewTenant({ ...newTenant, ownerEmail: e.target.value })}
            />
          </div>
          <SelectInput
            label="Subscription Plan"
            value={newTenant.plan}
            onChange={(e) => setNewTenant({ ...newTenant, plan: e.target.value as TenantPlan })}
          >
            <option value="starter">Starter — $49/mo</option>
            <option value="growth">Growth — $129/mo</option>
            <option value="enterprise">Enterprise — $299/mo</option>
          </SelectInput>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Brand Accent Color</p>
            <div className="flex items-center gap-2">
              {BRAND_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-pressed={newTenant.brandColor === hex}
                  onClick={() => setNewTenant({ ...newTenant, brandColor: hex })}
                  aria-label={`Select color ${hex}`}
                  className={`h-9 w-9 rounded-xl transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-600 ${
                    newTenant.brandColor === hex ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <ToggleSwitch
            checked={newTenant.dischubEnabled}
            onChange={(val) => setNewTenant({ ...newTenant, dischubEnabled: val })}
            label="Enable Dischub Local Payments"
            description="Activates EcoCash, InnBucks, OneMoney, O'mari & ZimSwitch checkout"
          />

          {createError && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {createError}
            </p>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="brand" loading={creating}>
              Provision Tenant
            </Button>
          </div>
        </form>
      </Drawer>

      {/* Delete Tenant Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Remove ${deleteTarget?.orgName ?? 'tenant'}?`}
        description="This permanently deletes the tenant workspace, appointments, and Dischub payment records from this sandbox."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={handleDeleteTenant}>
              Delete Tenant
            </Button>
          </>
        }
      />
    </div>
  );
}
