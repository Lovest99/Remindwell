import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Search, Send } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Appointment, AppointmentStatus } from '../../packages/core/schemas/remindwell';
import {
  addDays,
  formatCurrency,
  formatLongDate,
  formatRelativeTimestamp,
  getTodayISO,
} from '../../packages/core/utils/format';
import { downloadAppointmentsCSV } from '../../packages/core/utils/ics';
import {
  Button,
  Drawer,
  SelectInput,
  StatusPill,
  TableSkeleton,
  TextInput,
  useToast,
} from '../../packages/ui';
import { useWorkspace } from '../../shells/WorkspaceContext';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function AppointmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const { branch, providers, services, refreshWorkspace, dataVersion } = useWorkspace();

  const [startDate, setStartDate] = useState(() => getTodayISO());
  const [endDate, setEndDate] = useState(() => addDays(getTodayISO(), 14));
  const [statusFilter, setStatusFilter] = useState<string>(
    () => searchParams.get('status') ?? 'all'
  );
  const [providerFilter, setProviderFilter] = useState('all');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');

  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  usePageMeta({
    title: `Appointments — ${branch?.name ?? 'Remindwell'}`,
    description: 'Search, filter, update, and export upcoming clinic appointments.',
    canonicalPath: '/app/appointments',
  });

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    const paramQ = searchParams.get('q');
    if (paramStatus) setStatusFilter(paramStatus);
    if (paramQ !== null) setSearch(paramQ);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    remindwellApi
      .getAppointments({
        startDate,
        endDate,
        status: statusFilter as AppointmentStatus | 'all',
        providerId: providerFilter,
        serviceId: serviceFilter,
      })
      .then((res) => {
        if (!active) return;
        const q = search.trim().toLowerCase();
        const filtered = q
          ? res.appointments.filter(
              (a) =>
                a.patientName.toLowerCase().includes(q) ||
                a.patientPhone.toLowerCase().includes(q) ||
                a.refCode.toLowerCase().includes(q) ||
                a.serviceName.toLowerCase().includes(q)
            )
          : res.appointments;
        setAppointments(filtered);
      })
      .catch(() => {
        if (active) showToast('Could not load appointments.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [startDate, endDate, statusFilter, providerFilter, serviceFilter, search, dataVersion, showToast]);

  const handleStatusChange = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    const prevStatus = apt.status;
    setAppointments((prev) =>
      prev.map((a) => (a.id === apt.id ? { ...a, status: nextStatus } : a))
    );
    if (selected?.id === apt.id) {
      setSelected({ ...selected, status: nextStatus });
    }
    setBusyId(apt.id);
    try {
      const updated = await remindwellApi.updateAppointmentStatus(apt.id, nextStatus);
      setAppointments((prev) => prev.map((a) => (a.id === apt.id ? updated : a)));
      if (selected?.id === apt.id) setSelected(updated);
      await refreshWorkspace();
      showToast(`${apt.patientName} marked ${nextStatus.replace('_', ' ')}.`, 'success', {
        onUndo: async () => {
          await remindwellApi.updateAppointmentStatus(apt.id, prevStatus);
          await refreshWorkspace();
        },
      });
    } catch {
      setAppointments((prev) =>
        prev.map((a) => (a.id === apt.id ? { ...a, status: prevStatus } : a))
      );
      showToast('Status update failed. Reverted.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleResend = async (apt: Appointment) => {
    setBusyId(apt.id);
    try {
      const res = await remindwellApi.resendConfirmLink(apt.id);
      setAppointments((prev) =>
        prev.map((a) => (a.id === apt.id ? res.appointment : a))
      );
      if (selected?.id === apt.id) setSelected(res.appointment);
      showToast(`Confirmation link resent to ${apt.patientName}.`, 'success');
    } catch {
      showToast('Could not resend link.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const activeFiltersCount = useMemo(() => {
    let n = 0;
    if (statusFilter !== 'all') n++;
    if (providerFilter !== 'all') n++;
    if (serviceFilter !== 'all') n++;
    if (search.trim()) n++;
    return n;
  }, [statusFilter, providerFilter, serviceFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono tabular-nums text-[12px] text-[#78938C]">
            {appointments.length} matching visits
          </p>
          <h1 className="font-display text-[28px] sm:text-[36px] font-semibold leading-tight text-[#FAF8F5] mt-1">
            Appointments
          </h1>
        </div>
        <Button
          variant="secondary"
          tone="dark"
          size="sm"
          disabled={appointments.length === 0}
          onClick={() => {
            downloadAppointmentsCSV(
              appointments,
              `appointments-${startDate}-to-${endDate}.csv`
            );
            showToast('Exported CSV.', 'success');
          }}
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <div className="rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim p-4 space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <TextInput
            label="Search"
            placeholder="Patient, phone, or ref"
            leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <TextInput
            label="From date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <TextInput
            label="To date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
          <SelectInput
            label="Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              const next = new URLSearchParams(searchParams);
              if (e.target.value === 'all') next.delete('status');
              else next.set('status', e.target.value);
              setSearchParams(next, { replace: true });
            }}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'booked', label: 'Unconfirmed' },
              { value: 'confirmed', label: 'Confirmed' },
              { value: 'rescheduled', label: 'Rescheduled' },
              { value: 'attended', label: 'Attended' },
              { value: 'no_show', label: 'No-show' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
          <SelectInput
            label="Clinician"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All clinicians' },
              ...providers.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="w-full sm:w-64">
            <SelectInput
              label="Service"
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All services' },
                ...services.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          </div>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setProviderFilter('all');
                setServiceFilter('all');
                setSearch('');
                setSearchParams({}, { replace: true });
              }}
              className="text-[13px] text-[#5EEAD4] hover:underline underline-offset-4 cursor-pointer self-end pb-2"
            >
              Clear {activeFiltersCount} filter{activeFiltersCount > 1 ? 's' : ''}
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : appointments.length === 0 ? (
        <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-8 text-center">
          <p className="font-display text-[20px] text-[#FAF8F5]">
            No appointments match these filters.
          </p>
          <p className="text-[14px] text-[#78938C] mt-1">
            Widen the date range or clear filters to see more visits.
          </p>
        </div>
      ) : (
        <>
          <div className="sm:hidden rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim divide-y divide-[#15302B] overflow-hidden">
            {appointments.map((apt) => (
              <button
                key={apt.id}
                type="button"
                onClick={() => setSelected(apt)}
                className="w-full text-left p-4 space-y-1.5 cursor-pointer hover:bg-[#122D28]/80 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-[13px] text-[#A7F3D0]">
                    {formatLongDate(apt.date)} · {apt.startTime}
                  </span>
                  <StatusPill status={apt.status} />
                </div>
                <div className="text-[16px] font-semibold text-[#FAF8F5]">
                  {apt.patientName}
                </div>
                <div className="text-[13px] text-[#9DB5AF]">
                  {apt.serviceName} · {apt.providerName}
                </div>
              </button>
            ))}
          </div>

          <div className="hidden sm:block rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A3933] font-mono text-[11px] uppercase tracking-wider text-[#78938C]">
                  <th className="py-3 px-4 font-medium">When</th>
                  <th className="py-3 px-4 font-medium">Patient</th>
                  <th className="py-3 px-4 font-medium">Service</th>
                  <th className="py-3 px-4 font-medium">Clinician</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#15302B] text-[14px]">
                {appointments.map((apt) => (
                  <tr
                    key={apt.id}
                    onClick={() => setSelected(apt)}
                    className="hover:bg-[#102823] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono tabular-nums text-[13px] font-medium text-[#FAF8F5]">
                        {formatLongDate(apt.date)}
                      </div>
                      <div className="font-mono tabular-nums text-[12px] text-[#78938C]">
                        {apt.startTime} · {apt.refCode}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#FAF8F5]">{apt.patientName}</div>
                      <div className="font-mono tabular-nums text-[12px] text-[#78938C]">
                        {apt.patientPhone}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#C5DAD5]">
                      <div>{apt.serviceName}</div>
                      {apt.depositAmountCents ? (
                        <div className="font-mono tabular-nums text-[11px] text-[#A7F3D0]">
                          Deposit {formatCurrency(apt.depositAmountCents)} ·{' '}
                          {apt.depositPaid ? 'Paid' : 'Due'}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3.5 px-4 text-[#9DB5AF]">{apt.providerName}</td>
                    <td className="py-3.5 px-4">
                      <StatusPill status={apt.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.patientName ?? ''}
        subtitle={
          selected
            ? `${selected.refCode} · ${formatLongDate(selected.date)} at ${selected.startTime}`
            : undefined
        }
        footer={
          selected && (
            <Button
              size="sm"
              tone="dark"
              variant="secondary"
              fullWidth
              loading={busyId === selected.id}
              onClick={() => void handleResend(selected)}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Resend confirmation link
            </Button>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <StatusPill status={selected.status} />
              <span className="font-mono tabular-nums text-[14px] text-[#FAF8F5]">
                {formatCurrency(selected.priceCents)}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-[10px] border border-[#1A3933] bg-[#071412] p-4 text-[13px]">
              <div>
                <dt className="text-[#78938C]">Service</dt>
                <dd className="text-[#FAF8F5] font-medium mt-0.5">{selected.serviceName}</dd>
              </div>
              <div>
                <dt className="text-[#78938C]">Clinician</dt>
                <dd className="text-[#FAF8F5] font-medium mt-0.5">{selected.providerName}</dd>
              </div>
              <div>
                <dt className="text-[#78938C]">Phone</dt>
                <dd className="font-mono text-[#FAF8F5] mt-0.5">{selected.patientPhone}</dd>
              </div>
              <div>
                <dt className="text-[#78938C]">Confirm link</dt>
                <dd className="font-mono text-[12px] text-[#A7F3D0] mt-0.5 truncate">
                  /c/{selected.confirmToken}
                </dd>
              </div>
            </dl>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#78938C] mb-2">
                Change status
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['confirmed', 'attended', 'no_show', 'cancelled'] as AppointmentStatus[]).map(
                  (st) => (
                    <Button
                      key={st}
                      size="sm"
                      tone="dark"
                      variant={selected.status === st ? 'mint' : 'secondary'}
                      disabled={busyId === selected.id}
                      onClick={() => void handleStatusChange(selected, st)}
                    >
                      {st.replace('_', ' ')}
                    </Button>
                  )
                )}
              </div>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#78938C] mb-2">
                History
              </p>
              {selected.history.length === 0 ? (
                <p className="text-[13px] text-[#78938C]">No history recorded yet.</p>
              ) : (
                <ul className="space-y-2">
                  {selected.history.map((h) => (
                    <li
                      key={h.id}
                      className="rounded-[8px] border border-[#1A3933] bg-[#071412] p-3 text-[13px]"
                    >
                      <div className="flex justify-between gap-2">
                        <span className="font-medium text-[#FAF8F5]">{h.action}</span>
                        <span className="font-mono text-[11px] text-[#78938C]">
                          {formatRelativeTimestamp(h.timestamp)}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#9DB5AF] mt-1">{h.detail}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
