import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Search,
  Send,
  ArrowRight,
  RotateCcw,
  AlertCircle,
  SlidersHorizontal,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type {
  Appointment,
  AppointmentStatus,
  DischubPaymentMethod,
  Patient,
  Provider,
  Service,
} from '../../packages/core/schemas/remindwell';
import {
  addDays,
  formatCurrency,
  formatLongDate,
  formatRelativeTimestamp,
  getTodayISO,
} from '../../packages/core/utils/format';
import { downloadAppointmentsCSV } from '../../packages/core/utils/ics';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  DISCHUB_METHODS,
  Drawer,
  PaymentMethodLogo,
  SelectInput,
  STATUS_ACCENT_BAR,
  STATUS_LABELS,
  StatusPill,
  TableSkeleton,
  TextInput,
  useToast,
} from '../../packages/ui';

const ALL_STATUSES: AppointmentStatus[] = [
  'booked',
  'confirmed',
  'rescheduled',
  'cancelled',
  'no_show',
  'attended',
];

export function AppointmentsPage() {
  const { showToast } = useToast();
  const defaultStart = useMemo(() => getTodayISO(), []);
  const defaultEnd = useMemo(() => addDays(defaultStart, 13), [defaultStart]);

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | 'all'>('all');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Create Appointment Drawer
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState('');
  const [createForm, setCreateForm] = useState({
    patientId: '',
    serviceId: '',
    providerId: '',
    date: defaultStart,
    startTime: '10:00',
    paymentMethod: '' as '' | DischubPaymentMethod,
  });

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (statusFilter !== 'all') n += 1;
    if (providerFilter !== 'all') n += 1;
    if (serviceFilter !== 'all') n += 1;
    if (startDate !== defaultStart || endDate !== defaultEnd) n += 1;
    return n;
  }, [statusFilter, providerFilter, serviceFilter, startDate, endDate, defaultStart, defaultEnd]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await remindwellApi.getAppointments({
        startDate,
        endDate,
        status: statusFilter,
        providerId: providerFilter,
        serviceId: serviceFilter,
      });
      setAppointments(res.appointments);
      setProviders(res.providers);
      setServices(res.services);
      setPatients(res.patients);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, statusFilter, providerFilter, serviceFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter(
      (a) =>
        a.patientName.toLowerCase().includes(q) ||
        a.patientPhone.toLowerCase().includes(q) ||
        a.refCode.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q)
    );
  }, [appointments, query]);

  const handleExportCSV = () => {
    if (filtered.length === 0) {
      showToast('No appointments to export', 'info');
      return;
    }
    downloadAppointmentsCSV(filtered, `remindwell-appointments-${startDate}-to-${endDate}.csv`);
    showToast(`Exported ${filtered.length} appointments to CSV`, 'success');
  };

  const handleResetFilters = () => {
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
    setStatusFilter('all');
    setProviderFilter('all');
    setServiceFilter('all');
    setQuery('');
  };

  const handleChangeStatus = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    const prevList = appointments;
    const prevSelected = selected;
    setAppointments((prev) =>
      prev.map((a) => (a.id === apt.id ? { ...a, status: nextStatus } : a))
    );
    setSelected({ ...apt, status: nextStatus });
    setUpdatingStatus(true);

    try {
      const updated = await remindwellApi.updateAppointmentStatus(apt.id, nextStatus);
      setAppointments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setSelected(updated);
      showToast(`Status updated to ${STATUS_LABELS[nextStatus]}`, 'success');
    } catch (err) {
      setAppointments(prevList);
      setSelected(prevSelected);
      showToast(err instanceof Error ? err.message : 'Update failed — rolled back', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleResendLink = async (apt: Appointment) => {
    try {
      const { appointment, confirmUrl } = await remindwellApi.resendConfirmLink(apt.id);
      setSelected(appointment);
      setAppointments((prev) => prev.map((a) => (a.id === appointment.id ? appointment : a)));
      try {
        await navigator.clipboard.writeText(confirmUrl);
      } catch {
        // ignore clipboard error
      }
      showToast('Confirmation link resent and copied', 'success');
    } catch {
      showToast('Unable to resend confirmation link', 'error');
    }
  };

  const openCreateDrawer = () => {
    const firstSvc = services[0];
    setCreateForm({
      patientId: patients[0]?.id ?? '',
      serviceId: firstSvc?.id ?? '',
      providerId: firstSvc?.providerIds[0] ?? providers[0]?.id ?? '',
      date: startDate,
      startTime: '11:00',
      paymentMethod: '',
    });
    setCreateErr('');
    setCreateOpen(true);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.patientId || !createForm.serviceId || !createForm.providerId) {
      setCreateErr('Please select patient, service, and clinician.');
      return;
    }
    setCreating(true);
    setCreateErr('');
    try {
      const created = await remindwellApi.createAppointment({
        patientId: createForm.patientId,
        serviceId: createForm.serviceId,
        providerId: createForm.providerId,
        date: createForm.date,
        startTime: createForm.startTime,
        paymentMethod: createForm.paymentMethod || undefined,
      });
      setCreateOpen(false);
      showToast(`Created appointment ${created.refCode}`, 'success');
      await loadData();
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'Unable to schedule appointment.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
            Appointments
          </h1>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {filtered.length} scheduled · {formatLongDate(startDate)} – {formatLongDate(endDate)}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="secondary" onClick={handleExportCSV}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="primary"
            onClick={openCreateDrawer}
            className="bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 border-0"
          >
            <Plus className="h-4 w-4" />
            New appointment
          </Button>
        </div>
      </div>

      {/* Mobile compact search + filter toggle so list stays above fold */}
      <div className="md:hidden flex items-center gap-2">
        <div className="relative flex-1">
          <TextInput
            aria-label="Search appointments by patient, phone, or reference"
            placeholder="Search patient, phone, or ref..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
        </div>
        <Button
          variant={activeFilterCount > 0 ? 'primary' : 'secondary'}
          onClick={() => setMobileFiltersOpen((v) => !v)}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
        </Button>
      </div>

      {/* Filters panel: always visible on md+, collapsible on mobile */}
      <div
        className={`${
          mobileFiltersOpen ? 'grid' : 'hidden md:grid'
        } rounded-2xl border border-slate-200 bg-white p-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 shadow-xs`}
      >
        <TextInput
          type="date"
          label="From"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <TextInput
          type="date"
          label="To"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
        <SelectInput
          label="Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as AppointmentStatus | 'all')}
        >
          <option value="all">All statuses</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st]}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          label="Provider"
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
        >
          <option value="all">All providers</option>
          {providers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          label="Service"
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
        >
          <option value="all">All services</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectInput>
        <div className="relative hidden md:block">
          <TextInput
            label="Search"
            placeholder="Patient or ref..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-[38px] pointer-events-none"
            aria-hidden="true"
          />
        </div>
        {activeFilterCount > 0 && (
          <div className="md:hidden flex justify-end pt-1">
            <Button size="sm" variant="ghost" onClick={handleResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </Button>
          </div>
        )}
      </div>

      {/* Results: Mobile Native Cards + Desktop Data Table */}
      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={loadData}>
            Retry
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">
            No appointments match these filters
          </p>
          <p className="text-xs text-slate-500">
            Try expanding your date range or clearing status and provider filters.
          </p>
          <div className="pt-1">
            <Button size="sm" variant="secondary" onClick={handleResetFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Card List (375px thumb-first ergonomics) */}
          <div className="md:hidden divide-y divide-slate-200/90 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            {filtered.map((apt) => (
              <button
                key={apt.id}
                type="button"
                onClick={() => setSelected(apt)}
                className="w-full text-left flex items-stretch hover:bg-slate-50 active:bg-slate-100/70 transition-colors cursor-pointer"
              >
                <div className={`w-1 shrink-0 ${STATUS_ACCENT_BAR[apt.status]}`} aria-hidden="true" />
                <div className="flex-1 min-w-0 px-3.5 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                      {formatLongDate(apt.date)} ·{' '}
                      <span className="font-mono font-semibold text-slate-900">
                        {apt.startTime}
                      </span>
                    </span>
                    <StatusPill status={apt.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {apt.patientName}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {apt.serviceName} · {apt.providerName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {formatCurrency(apt.priceCents)}
                      </span>
                      <ChevronRight className="h-4 w-4 text-slate-300" />
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Desktop High-Density Data Table */}
          <div className="hidden md:block rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Service</th>
                    <th className="py-3 px-4">Provider</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((apt) => (
                    <tr
                      key={apt.id}
                      tabIndex={0}
                      onClick={() => setSelected(apt)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelected(apt);
                        }
                      }}
                      className="hover:bg-slate-50/90 cursor-pointer transition-colors focus-visible:outline-none focus-visible:bg-teal-50/50"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-slate-900 block">
                          {formatLongDate(apt.date)}
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {apt.startTime} – {apt.endTime}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-slate-900 block">{apt.patientName}</span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {apt.patientPhone}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {apt.serviceName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {apt.providerName}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusPill status={apt.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {apt.depositPaid && apt.paymentMethod && (
                            <PaymentMethodLogo method={apt.paymentMethod} size="sm" />
                          )}
                          <span>{formatCurrency(apt.priceCents)}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Row Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.patientName ?? ''}
        subtitle={
          selected
            ? `${selected.refCode} · ${formatLongDate(selected.date)} at ${selected.startTime}`
            : undefined
        }
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <StatusPill status={selected.status} />
              <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {formatCurrency(selected.priceCents)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm border-y border-slate-200 py-4">
              <div>
                <dt className="text-xs text-slate-500">Service</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selected.serviceName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Provider</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{selected.providerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Phone</dt>
                <dd className="font-mono text-xs text-slate-800 mt-0.5">{selected.patientPhone}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Email</dt>
                <dd className="text-xs text-slate-800 mt-0.5 truncate">
                  {selected.patientEmail || '—'}
                </dd>
              </div>
            </dl>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-slate-500">Change status</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ALL_STATUSES.map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    disabled={updatingStatus}
                    variant={selected.status === st ? 'primary' : 'secondary'}
                    onClick={() => handleChangeStatus(selected, st)}
                  >
                    {STATUS_LABELS[st]}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button size="sm" variant="secondary" onClick={() => handleResendLink(selected)}>
                <Send className="h-3.5 w-3.5" />
                Resend confirmation link
              </Button>
              <Link to={`/c/${selected.confirmToken}`}>
                <Button size="sm" variant="ghost">
                  Open confirm page
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            {selected.depositPaid && selected.paymentMethod && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <PaymentMethodLogo method={selected.paymentMethod} size="sm" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-950">Dischub deposit paid</p>
                    <p className="text-[11px] text-emerald-800">
                      {DISCHUB_METHODS[selected.paymentMethod].name}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-emerald-900 tabular-nums">
                  {formatCurrency(selected.depositAmountCents ?? 0)}
                </span>
              </div>
            )}

            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-medium text-slate-500">History</h3>
              {selected.history.length === 0 ? (
                <p className="text-xs text-slate-400">No history events yet.</p>
              ) : (
                <ol className="space-y-3 border-l border-slate-200 pl-4 ml-1">
                  {selected.history.map((h) => (
                    <li key={h.id} className="space-y-0.5">
                      <p className="text-xs font-medium text-slate-900">{h.action}</p>
                      <p className="text-xs text-slate-500">{h.detail}</p>
                      <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {formatRelativeTimestamp(h.timestamp)} · {h.actor}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* New Appointment Drawer */}
      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New appointment"
        subtitle="Create a scheduled clinic visit"
      >
        <form onSubmit={handleCreateAppointment} className="space-y-4">
          <SelectInput
            label="Patient"
            value={createForm.patientId}
            onChange={(e) => setCreateForm((f) => ({ ...f, patientId: e.target.value }))}
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.phone})
              </option>
            ))}
          </SelectInput>
          <SelectInput
            label="Service"
            value={createForm.serviceId}
            onChange={(e) => setCreateForm((f) => ({ ...f, serviceId: e.target.value }))}
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.durationMinutes} min · {formatCurrency(s.priceCents)})
              </option>
            ))}
          </SelectInput>
          <SelectInput
            label="Clinician"
            value={createForm.providerId}
            onChange={(e) => setCreateForm((f) => ({ ...f, providerId: e.target.value }))}
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectInput>
          <div className="grid grid-cols-2 gap-3">
            <TextInput
              type="date"
              label="Date"
              value={createForm.date}
              onChange={(e) => setCreateForm((f) => ({ ...f, date: e.target.value }))}
            />
            <TextInput
              type="time"
              label="Time"
              value={createForm.startTime}
              onChange={(e) => setCreateForm((f) => ({ ...f, startTime: e.target.value }))}
            />
          </div>
          <SelectInput
            label="Dischub deposit method (optional)"
            value={createForm.paymentMethod}
            onChange={(e) =>
              setCreateForm((f) => ({
                ...f,
                paymentMethod: e.target.value as '' | DischubPaymentMethod,
              }))
            }
          >
            <option value="">No deposit recorded now</option>
            {ALL_DISCHUB_METHOD_IDS.map((m) => (
              <option key={m} value={m}>
                {DISCHUB_METHODS[m].name} ({DISCHUB_METHODS[m].subtitle})
              </option>
            ))}
          </SelectInput>

          {createErr && (
            <p role="alert" className="text-xs text-red-600 font-medium">
              {createErr}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              <Plus className="h-4 w-4" />
              Schedule visit
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
