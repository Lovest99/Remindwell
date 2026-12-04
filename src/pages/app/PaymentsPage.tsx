import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Plus,
  Search,
  RotateCcw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Settings,
  ArrowUpRight,
  Copy,
  Check,
} from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type {
  DischubConfig,
  DischubPaymentMethod,
  DischubTransaction,
  Patient,
  Service,
} from '../../packages/core/schemas/remindwell';
import { formatCurrency, formatRelativeTimestamp } from '../../packages/core/utils/format';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  DISCHUB_METHODS,
  DischubLogo,
  Drawer,
  PaymentMethodLogo,
  SelectInput,
  Skeleton,
  TextInput,
  useToast,
} from '../../packages/ui';

type TxStatusFilter = 'all' | 'paid' | 'pending' | 'refunded';

const TX_STATUS_STYLES: Record<DischubTransaction['status'], string> = {
  paid: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border border-amber-200',
  refunded: 'bg-slate-100 text-slate-700 border border-slate-200',
  failed: 'bg-red-50 text-red-800 border border-red-200',
};

export function PaymentsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<DischubConfig | null>(null);
  const [transactions, setTransactions] = useState<DischubTransaction[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [summary, setSummary] = useState({
    totalCollectedCents: 0,
    pendingCents: 0,
    refundedCents: 0,
    netSettlementCents: 0,
    totalFeesCents: 0,
  });

  const [statusFilter, setStatusFilter] = useState<TxStatusFilter>('all');
  const [methodFilter, setMethodFilter] = useState<DischubPaymentMethod | 'all'>('all');
  const [search, setSearch] = useState('');
  const [refundingId, setRefundingId] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  // Collect / Create Payment Link Drawer
  const [collectOpen, setCollectOpen] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [payForm, setPayForm] = useState({
    patientId: '',
    patientName: '',
    patientPhone: '',
    serviceId: '',
    serviceName: '',
    amountDollars: '20',
    method: 'ecocash' as DischubPaymentMethod,
    payerAccount: '',
    mode: 'paid' as 'paid' | 'pending',
  });
  const [payError, setPayError] = useState('');

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await remindwellApi.getDischubLedger();
      setConfig(res.config);
      setTransactions(res.transactions);
      setPatients(res.patients);
      setServices(res.services);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Dischub payments ledger.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const methodTotals = useMemo(() => {
    const totals: Record<DischubPaymentMethod, { count: number; cents: number }> = {
      ecocash: { count: 0, cents: 0 },
      innbucks: { count: 0, cents: 0 },
      onemoney: { count: 0, cents: 0 },
      omari: { count: 0, cents: 0 },
      zimswitch: { count: 0, cents: 0 },
      visa: { count: 0, cents: 0 },
      mastercard: { count: 0, cents: 0 },
    };
    for (const tx of transactions) {
      if (tx.status === 'paid') {
        totals[tx.method].count += 1;
        totals[tx.method].cents += tx.amountCents;
      }
    }
    return totals;
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (methodFilter !== 'all' && tx.method !== methodFilter) return false;
      if (!q) return true;
      return (
        tx.patientName.toLowerCase().includes(q) ||
        tx.reference.toLowerCase().includes(q) ||
        tx.serviceName.toLowerCase().includes(q) ||
        tx.payerAccount.toLowerCase().includes(q)
      );
    });
  }, [transactions, statusFilter, methodFilter, search]);

  const openCollectDrawer = () => {
    const firstPatient = patients[0];
    const firstService = services.find((s) => s.requireDeposit) ?? services[0];
    const defaultMethod = config?.enabledMethods[0] ?? 'ecocash';
    setPayForm({
      patientId: firstPatient?.id ?? '',
      patientName: firstPatient?.name ?? '',
      patientPhone: firstPatient?.phone ?? '',
      serviceId: firstService?.id ?? '',
      serviceName: firstService
        ? `${firstService.name}${firstService.requireDeposit ? ' (Deposit)' : ''}`
        : 'Consultation Deposit',
      amountDollars: firstService
        ? String((firstService.requireDeposit ? firstService.depositAmountCents : firstService.priceCents) / 100)
        : '20',
      method: defaultMethod,
      payerAccount: firstPatient?.phone ?? '',
      mode: 'paid',
    });
    setPayError('');
    setCollectOpen(true);
  };

  const handleSelectPatient = (pid: string) => {
    const p = patients.find((item) => item.id === pid);
    setPayForm((prev) => ({
      ...prev,
      patientId: pid,
      patientName: p ? p.name : prev.patientName,
      patientPhone: p ? p.phone : prev.patientPhone,
      payerAccount: p ? p.phone : prev.payerAccount,
    }));
  };

  const handleSelectService = (sid: string) => {
    const s = services.find((item) => item.id === sid);
    setPayForm((prev) => ({
      ...prev,
      serviceId: sid,
      serviceName: s ? `${s.name}${s.requireDeposit ? ' (Deposit)' : ''}` : prev.serviceName,
      amountDollars: s
        ? String((s.requireDeposit ? s.depositAmountCents : s.priceCents) / 100)
        : prev.amountDollars,
    }));
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountCents = Math.round(Number(payForm.amountDollars) * 100);
    if (!payForm.patientName.trim() || !payForm.patientPhone.trim()) {
      setPayError('Patient name and phone number are required.');
      return;
    }
    if (!Number.isFinite(amountCents) || amountCents < 100) {
      setPayError('Enter a valid amount of at least $1.00.');
      return;
    }

    setPayError('');
    setSavingPayment(true);
    try {
      const created = await remindwellApi.createDischubPayment({
        patientName: payForm.patientName,
        patientPhone: payForm.patientPhone,
        serviceName: payForm.serviceName || 'Clinic Visit Deposit',
        amountCents,
        method: payForm.method,
        payerAccount: payForm.payerAccount || payForm.patientPhone,
        status: payForm.mode,
      });
      setCollectOpen(false);
      await loadLedger();
      showToast(
        payForm.mode === 'paid'
          ? `Recorded ${formatCurrency(created.amountCents)} via ${DISCHUB_METHODS[created.method].name} (${created.reference})`
          : `Dischub payment link created (${created.reference})`,
        'success'
      );
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleRefund = async (tx: DischubTransaction) => {
    setRefundingId(tx.id);
    try {
      await remindwellApi.refundDischubTransaction(tx.id);
      await loadLedger();
      showToast(`Refunded ${formatCurrency(tx.amountCents)} (${tx.reference})`, 'info');
    } catch {
      showToast('Unable to issue refund', 'error');
    } finally {
      setRefundingId(null);
    }
  };

  const handleCopyPaymentLink = async (tx: DischubTransaction) => {
    const link = `${window.location.origin}/pay/dischub/${tx.reference}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedRef(tx.reference);
      showToast(`Dischub payment link copied (${tx.reference})`, 'success');
      setTimeout(() => setCopiedRef(null), 1800);
    } catch {
      showToast('Copy failed', 'error');
    }
  };

  const availableMethods = config?.enabledMethods.length
    ? config.enabledMethods
    : ALL_DISCHUB_METHOD_IDS;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <DischubLogo dark compact />
            <span className="text-xs font-mono text-teal-300/90">
              {config?.merchantId ?? 'DH-ZW-LIVE'} · {config?.mode === 'sandbox' ? 'Sandbox' : 'Live'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            Dischub Payments & Settlements
          </h1>
          <p className="text-xs text-slate-300">
            Local mobile wallets & cards settled to{' '}
            <span className="text-white font-medium">
              {config?.settlementAccount ?? 'Stanbic ZW'}
            </span>{' '}
            ({config?.settlementCurrency ?? 'USD'})
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/app/settings">
            <button
              type="button"
              className="min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5" />
              Gateway Settings
            </button>
          </Link>
          <button
            type="button"
            onClick={openCollectDrawer}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Collect / Payment Link
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-22 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={loadLedger}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          {/* 4-KPI Summary Strip */}
          <div className="rounded-2xl border border-slate-200 bg-white grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 overflow-hidden shadow-xs">
            <div className="p-4">
              <p className="text-xs text-slate-500">Total collected</p>
              <p className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {formatCurrency(summary.totalCollectedCents)}
              </p>
              <p className="text-[11px] text-emerald-700 mt-0.5">Settled deposits & fees</p>
            </div>
            <div className="p-4 border-l border-slate-200/80 lg:border-l-0">
              <p className="text-xs text-slate-500">Net settlement</p>
              <p className="text-xl font-bold font-mono text-teal-800 tabular-nums mt-0.5">
                {formatCurrency(summary.netSettlementCents)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Next-day bank payout</p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Pending links</p>
              <p className="text-xl font-bold font-mono text-amber-700 tabular-nums mt-0.5">
                {formatCurrency(summary.pendingCents)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Awaiting patient PIN</p>
            </div>
            <div className="p-4 border-l border-slate-200/80 lg:border-l-0">
              <p className="text-xs text-slate-500">Dischub fees</p>
              <p className="text-xl font-bold font-mono text-slate-700 tabular-nums mt-0.5">
                {formatCurrency(summary.totalFeesCents)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">2.25% blended local rail</p>
            </div>
          </div>

          {/* Local Payment Rail Breakdown (Zero horizontal scroll: responsive wrapping grid) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Local Payment Rails</h2>
                <p className="text-xs text-slate-500">
                  Tap any rail to filter transactions · Powered by Dischub
                </p>
              </div>
              {methodFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setMethodFilter('all')}
                  className="text-xs font-semibold text-teal-800 hover:underline cursor-pointer"
                >
                  Clear rail filter
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {ALL_DISCHUB_METHOD_IDS.map((mId) => {
                const active = methodFilter === mId;
                const enabled = config?.enabledMethods.includes(mId) ?? true;
                const stat = methodTotals[mId];
                return (
                  <button
                    key={mId}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMethodFilter(active ? 'all' : mId)}
                    className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      active
                        ? 'border-teal-600 bg-gradient-to-br from-teal-50 to-emerald-50/50 ring-2 ring-teal-600/15'
                        : enabled
                        ? 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                        : 'border-slate-100 bg-slate-50/50 opacity-55'
                    }`}
                  >
                    <PaymentMethodLogo method={mId} size="sm" />
                    <div>
                      <p className="text-[11px] font-semibold text-slate-900 truncate">
                        {DISCHUB_METHODS[mId].name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-600 tabular-nums">
                        {formatCurrency(stat.cents)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Zero-Scroll Status Filter Grid + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              className="grid grid-cols-4 sm:inline-flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl"
              role="tablist"
              aria-label="Filter payments by status"
            >
              {(
                [
                  { key: 'all', label: 'All' },
                  { key: 'paid', label: 'Paid' },
                  { key: 'pending', label: 'Pending' },
                  { key: 'refunded', label: 'Refunded' },
                ] as Array<{ key: TxStatusFilter; label: string }>
              ).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`relative min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="payments-status-tab"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-lg bg-white shadow-xs"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <TextInput
                aria-label="Search Dischub transactions by reference, patient, or wallet"
                placeholder="Search ref, patient, or wallet..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Transactions Feed */}
          {filteredTransactions.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">No Dischub transactions match</p>
              <p className="text-xs text-slate-500">
                Collect a deposit or clear your rail and status filters.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter('all');
                    setMethodFilter('all');
                    setSearch('');
                  }}
                >
                  Reset filters
                </Button>
                <Button size="sm" variant="primary" onClick={openCollectDrawer}>
                  <Plus className="h-3.5 w-3.5" />
                  Collect payment
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {filteredTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PaymentMethodLogo method={tx.method} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {tx.patientName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 truncate">
                            {tx.reference} · {tx.payerAccount}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {formatCurrency(tx.amountCents)}
                        </p>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${TX_STATUS_STYLES[tx.status]}`}
                        >
                          {tx.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <span className="text-xs text-slate-600 truncate">{tx.serviceName}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {tx.status === 'pending' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleCopyPaymentLink(tx)}
                          >
                            {copiedRef === tx.reference ? (
                              <Check className="h-3 w-3 text-emerald-700" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy link
                          </Button>
                        )}
                        {tx.status === 'paid' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={refundingId === tx.id}
                            onClick={() => handleRefund(tx)}
                          >
                            <RotateCcw className="h-3 w-3" />
                            Refund
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Ledger Table */}
              <div className="hidden md:block rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Patient & Service</th>
                        <th className="py-3 px-4">Local Method</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-mono text-xs font-semibold text-slate-900">
                              {tx.reference}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {formatRelativeTimestamp(tx.createdAt)}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">{tx.patientName}</p>
                            <p className="text-xs text-slate-500">
                              {tx.serviceName}
                              {tx.appointmentRef ? ` · ${tx.appointmentRef}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <PaymentMethodLogo method={tx.method} size="sm" />
                              <div>
                                <p className="text-xs font-semibold text-slate-800">
                                  {DISCHUB_METHODS[tx.method].name}
                                </p>
                                <p className="font-mono text-[11px] text-slate-500">
                                  {tx.payerAccount}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${TX_STATUS_STYLES[tx.status]}`}
                            >
                              {tx.status === 'paid' ? (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              ) : tx.status === 'pending' ? (
                                <Clock className="h-3 w-3" aria-hidden="true" />
                              ) : tx.status === 'refunded' ? (
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              )}
                              {tx.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <p className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                              {formatCurrency(tx.amountCents)}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400 tabular-nums">
                              Fee {formatCurrency(tx.gatewayFeeCents)}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {tx.status === 'pending' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleCopyPaymentLink(tx)}
                              >
                                {copiedRef === tx.reference ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                Copy link
                              </Button>
                            ) : tx.status === 'paid' ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                loading={refundingId === tx.id}
                                onClick={() => handleRefund(tx)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Refund
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* Collect Payment / Create Dischub Link Drawer */}
      <Drawer
        open={collectOpen}
        onClose={() => setCollectOpen(false)}
        title="Collect via Dischub"
        subtitle="Record desk mobile money/card payment or send a payment link"
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          {/* Mode toggle */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setPayForm((f) => ({ ...f, mode: 'paid' }))}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                payForm.mode === 'paid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Instant desk payment
            </button>
            <button
              type="button"
              onClick={() => setPayForm((f) => ({ ...f, mode: 'pending' }))}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                payForm.mode === 'pending'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Send payment link
            </button>
          </div>

          <SelectInput
            label="Existing patient"
            value={payForm.patientId}
            onChange={(e) => handleSelectPatient(e.target.value)}
          >
            <option value="">Walk-in / Custom patient</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.phone})
              </option>
            ))}
          </SelectInput>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextInput
              label="Patient name"
              required
              value={payForm.patientName}
              onChange={(e) => setPayForm((f) => ({ ...f, patientName: e.target.value }))}
            />
            <TextInput
              label="Phone number"
              required
              value={payForm.patientPhone}
              onChange={(e) => setPayForm((f) => ({ ...f, patientPhone: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectInput
              label="Service"
              value={payForm.serviceId}
              onChange={(e) => handleSelectService(e.target.value)}
            >
              <option value="">Custom fee</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({formatCurrency(s.priceCents)})
                </option>
              ))}
            </SelectInput>
            <TextInput
              label={`Amount (${config?.settlementCurrency ?? 'USD'})`}
              type="number"
              min="1"
              step="0.50"
              required
              value={payForm.amountDollars}
              onChange={(e) => setPayForm((f) => ({ ...f, amountDollars: e.target.value }))}
            />
          </div>

          {/* Local Payment Method Real-Logo Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Select Dischub local payment method
            </label>
            <div className="grid grid-cols-2 gap-2">
              {availableMethods.map((mId) => {
                const selected = payForm.method === mId;
                return (
                  <button
                    key={mId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPayForm((f) => ({ ...f, method: mId }))}
                    className={`rounded-xl border p-2.5 flex items-center gap-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      selected
                        ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <PaymentMethodLogo method={mId} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {DISCHUB_METHODS[mId].name}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {DISCHUB_METHODS[mId].subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <TextInput
            label={
              DISCHUB_METHODS[payForm.method].category === 'mobile_money'
                ? `${DISCHUB_METHODS[payForm.method].name} wallet number`
                : `${DISCHUB_METHODS[payForm.method].name} last 4 digits / reference`
            }
            placeholder={
              DISCHUB_METHODS[payForm.method].category === 'mobile_money'
                ? 'e.g. 077 509 1142'
                : 'e.g. •••• 4821'
            }
            value={payForm.payerAccount}
            onChange={(e) => setPayForm((f) => ({ ...f, payerAccount: e.target.value }))}
          />

          {payError && (
            <p role="alert" className="text-xs text-red-600 font-medium">
              {payError}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCollectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingPayment}>
              <ArrowUpRight className="h-4 w-4" />
              {payForm.mode === 'paid' ? 'Record Dischub payment' : 'Generate payment link'}
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
