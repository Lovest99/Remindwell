import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { FileDown, AlertCircle } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { ReportsData } from '../../packages/core/schemas/remindwell';
import { addDays, formatCurrency, getTodayISO } from '../../packages/core/utils/format';
import { Button, Skeleton, TextInput } from '../../packages/ui';

type PresetKey = 28 | 56 | 84 | 'custom';

export function ReportsPage() {
  const todayISO = useMemo(() => getTodayISO(), []);
  const [activePreset, setActivePreset] = useState<PresetKey>(56);
  const [startDate, setStartDate] = useState(() => addDays(todayISO, -56));
  const [endDate, setEndDate] = useState(todayISO);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ReportsData | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await remindwellApi.getReports(startDate, endDate);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const applyPreset = (daysBack: 28 | 56 | 84) => {
    setActivePreset(daysBack);
    setStartDate(addDays(todayISO, -daysBack));
    setEndDate(todayISO);
  };

  const handleExportPDF = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
            Reports
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Booking volume, patient confirmations, no-show trends, and recovered revenue
          </p>
        </div>
        <Button variant="secondary" onClick={handleExportPDF} className="no-print">
          <FileDown className="h-4 w-4" />
          Export PDF
        </Button>
      </div>

      {/* Date Range Picker */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4 shadow-xs no-print">
        <div className="grid grid-cols-2 gap-3 flex-1 max-w-md">
          <TextInput
            type="date"
            label="From"
            value={startDate}
            onChange={(e) => {
              setActivePreset('custom');
              setStartDate(e.target.value);
            }}
          />
          <TextInput
            type="date"
            label="To"
            value={endDate}
            onChange={(e) => {
              setActivePreset('custom');
              setEndDate(e.target.value);
            }}
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { days: 28, label: 'Last 30 days' },
              { days: 56, label: 'Last 8 weeks' },
              { days: 84, label: 'Last 12 weeks' },
            ] as const
          ).map((preset) => (
            <Button
              key={preset.days}
              size="sm"
              variant={activePreset === preset.days ? 'primary' : 'secondary'}
              onClick={() => applyPreset(preset.days)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-72 rounded-2xl" />
            ))}
          </div>
        </div>
      ) : error || !data ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <p className="text-sm text-red-800">{error ?? 'No report data available.'}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={loadReports}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/90 p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">Total bookings</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
                {data.summary.totalBookings}
              </p>
              <p className="text-xs text-emerald-700 mt-1 tabular-nums">
                +{data.summary.deltaBookingsPct}% vs prior
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-white to-emerald-50/40 p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">Confirmation rate</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
                {data.summary.confirmationRate}%
              </p>
              <p className="text-xs text-emerald-700 mt-1 tabular-nums">
                +{data.summary.deltaConfirmationPts} pts via reminders
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50/90 p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">No-show rate</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
                {data.summary.noShowRate}%
              </p>
              <p className="text-xs text-emerald-700 mt-1 tabular-nums">
                {data.summary.deltaNoShowPts} pts reduction
              </p>
            </div>
            <div className="rounded-2xl border border-teal-200/70 bg-gradient-to-br from-teal-900 to-slate-900 text-white p-4 shadow-xs">
              <p className="text-xs font-medium text-teal-200">Est. revenue recovered</p>
              <p className="text-xl sm:text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
                {formatCurrency(data.summary.estimatedRevenueRecoveredCents)}
              </p>
              <p className="text-xs text-teal-300/90 mt-1">Confirmed, Dischub & backfilled</p>
            </div>
          </div>

          {/* 4 Recharts Panels */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Bookings per week</h2>
                <p className="text-xs text-slate-500">Completed and scheduled appointments</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.weekly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="bookingsBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0f766e" />
                        <stop offset="100%" stopColor="#14b8a6" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="week"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                      }}
                    />
                    <Bar
                      dataKey="bookings"
                      name="Bookings"
                      fill="url(#bookingsBarGrad)"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">Confirmation rate</h2>
                <p className="text-xs text-slate-500">Percentage of appointments confirmed ahead</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data.weekly}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="week"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[50, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [`${val ?? 0}%`, 'Confirmation rate']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="confirmationRate"
                      stroke="#16a34a"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#16a34a' }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">No-show rate</h2>
                <p className="text-xs text-slate-500">Weekly missed visits percentage</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={data.weekly}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="week"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 20]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [`${val ?? 0}%`, 'No-show rate']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="noShowRate"
                      stroke="#dc2626"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#dc2626' }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  Estimated revenue recovered
                </h2>
                <p className="text-xs text-slate-500">
                  Protected visit value from confirmations & backfills (USD)
                </p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.weekly}
                    margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0f766e" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#0f766e" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="week"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `$${v}`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [`$${val ?? 0}`, 'Recovered']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                        boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenueRecovered"
                      stroke="#0f766e"
                      strokeWidth={2.25}
                      fill="url(#revFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Two Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top no-show patients */}
            <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">Top no-show patients</h2>
                <p className="text-xs text-slate-500">
                  Consider requiring deposits or 2h phone confirmation
                </p>
              </div>
              {data.topNoShowPatients.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-500">
                  No missed visits recorded in this period.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Patient</th>
                        <th className="py-2.5 px-3 text-right">No-shows</th>
                        <th className="py-2.5 px-3 text-right">Rate</th>
                        <th className="py-2.5 px-4 text-right">Est. impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {data.topNoShowPatients.map((row) => (
                        <tr key={row.patientId}>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">{row.patientName}</p>
                            <p className="font-mono text-[11px] text-slate-500">{row.phone}</p>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-red-700 font-semibold tabular-nums">
                            {row.noShowCount}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                            {row.noShowRate}%
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums">
                            {formatCurrency(row.estimatedLostCents)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Per-provider confirmation rate with clean inline progress bar */}
            <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  Per-provider confirmation rate
                </h2>
                <p className="text-xs text-slate-500">
                  Confirmation and attendance breakdown by clinician
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Provider</th>
                      <th className="py-2.5 px-3 text-right">Bookings</th>
                      <th className="py-2.5 px-3 text-right">Confirmed</th>
                      <th className="py-2.5 px-4 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {data.providerStats.map((row) => (
                      <tr key={row.providerId}>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{row.providerName}</p>
                          <p className="text-xs text-slate-500">{row.role}</p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {row.totalBookings}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {row.confirmedCount}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex flex-col items-end gap-1 min-w-[68px]">
                            <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                              {row.confirmationRate}%
                            </span>
                            <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-600"
                                style={{ width: `${row.confirmationRate}%` }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
