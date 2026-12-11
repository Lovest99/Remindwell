import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Printer } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { ReportsData } from '../../packages/core/schemas/remindwell';
import { addDays, formatCurrency, getTodayISO } from '../../packages/core/utils/format';
import { Button, CardSkeleton, TextInput, useToast } from '../../packages/ui';
import { useWorkspace } from '../../shells/WorkspaceContext';
import { usePageMeta } from '../../packages/core/utils/seo';

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#071412',
  border: '1px solid #1E4039',
  borderRadius: '8px',
  color: '#FAF8F5',
  fontSize: '12px',
  fontFamily: 'JetBrains Mono, monospace',
};

export default function ReportsPage() {
  const { showToast } = useToast();
  const { branch, dataVersion } = useWorkspace();

  const [startDate, setStartDate] = useState(() => addDays(getTodayISO(), -42));
  const [endDate, setEndDate] = useState(() => getTodayISO());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ReportsData | null>(null);

  usePageMeta({
    title: `Reports — ${branch?.name ?? 'Remindwell'}`,
    description: 'Bookings, confirmation rate, no-show trend, and revenue recovered.',
    canonicalPath: '/app/reports',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    remindwellApi
      .getReports(startDate, endDate)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) showToast('Could not load reports.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [startDate, endDate, dataVersion, showToast]);

  const weekly = data?.weekly ?? [];
  const firstWeek = weekly[0];
  const lastWeek = weekly[weekly.length - 1];

  const bookingsInterpretation =
    firstWeek && lastWeek
      ? `Bookings moved from ${firstWeek.bookings} in ${firstWeek.week} to ${lastWeek.bookings} in ${lastWeek.week} (${
          lastWeek.bookings >= firstWeek.bookings ? '+' : ''
        }${lastWeek.bookings - firstWeek.bookings} visits/week).`
      : 'Weekly booking volume appears here once visits are logged.';

  const confirmInterpretation =
    firstWeek && lastWeek
      ? `Advance confirmations rose to ${lastWeek.confirmationRate}% in ${lastWeek.week}, up ${
          data?.summary.deltaConfirmationPts ?? 0
        } points against baseline.`
      : 'Confirmation trend updates as patients tap their WhatsApp link.';

  const noShowInterpretation =
    firstWeek && lastWeek
      ? `No-shows dropped to ${lastWeek.noShowRate}% in ${lastWeek.week}; dental visits with deposits missed zero slots.`
      : 'No-show rates track missed visits against total booked slots.';

  const revenueInterpretation = data
    ? `Estimated ${formatCurrency(
        data.summary.estimatedRevenueRecoveredCents
      )} recovered across the selected window from confirmed visits and filled cancellations.`
    : 'Revenue recovery calculates value from prevented no-shows and backfilled slots.';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[12px] text-[#78938C]">
            {branch?.name ?? 'Clinic'} · Performance
          </p>
          <h1 className="font-display text-[28px] sm:text-[36px] font-semibold leading-tight text-[#FAF8F5] mt-1">
            Reports
          </h1>
        </div>

        <Button
          variant="secondary"
          tone="dark"
          size="sm"
          onClick={() => window.print()}
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          Export PDF
        </Button>
      </div>

      {/* Date range selector */}
      <div className="rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim p-4 grid sm:grid-cols-2 gap-3 max-w-[460px]">
        <TextInput
          label="From"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <TextInput
          label="To"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
      </div>

      {loading || !data ? (
        <CardSkeleton count={4} />
      ) : (
        <>
          {/* Architectural hairline KPI grid */}
          <div className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#0A1A17] rw-specular-rim grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#15302B]">
            <div className="p-5">
              <div className="text-[12px] text-[#78938C]">Total bookings</div>
              <div className="font-mono tabular-nums text-[30px] font-semibold text-[#FAF8F5] mt-1 leading-none">
                {data.summary.totalBookings}
              </div>
              <div className="font-mono tabular-nums text-[11px] text-[#5EEAD4] mt-2">
                +{data.summary.deltaBookingsPct}% vs prior
              </div>
            </div>
            <div className="p-5">
              <div className="text-[12px] text-[#78938C]">Confirmation rate</div>
              <div className="font-mono tabular-nums text-[30px] font-semibold text-[#A7F3D0] mt-1 leading-none">
                {data.summary.confirmationRate}%
              </div>
              <div className="font-mono tabular-nums text-[11px] text-[#5EEAD4] mt-2">
                +{data.summary.deltaConfirmationPts} pts
              </div>
            </div>
            <div className="p-5">
              <div className="text-[12px] text-[#78938C]">No-show rate</div>
              <div className="font-mono tabular-nums text-[30px] font-semibold text-[#FAF8F5] mt-1 leading-none">
                {data.summary.noShowRate}%
              </div>
              <div className="font-mono tabular-nums text-[11px] text-[#5EEAD4] mt-2">
                {data.summary.deltaNoShowPts} pts
              </div>
            </div>
            <div className="p-5">
              <div className="text-[12px] text-[#78938C]">Revenue recovered</div>
              <div className="font-mono tabular-nums text-[30px] font-semibold text-[#A7F3D0] mt-1 leading-none">
                {formatCurrency(data.summary.estimatedRevenueRecoveredCents)}
              </div>
              <div className="font-mono text-[11px] text-[#78938C] mt-2">
                Confirmed + backfilled
              </div>
            </div>
          </div>

          {/* 4 Studio Charts with gradient fills & hairline caption footers */}
          <div className="grid lg:grid-cols-2 gap-5">
            {/* 1. Bookings per week */}
            <section className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#0A1A17] rw-specular-rim p-5 space-y-4">
              <h2 className="font-display text-[19px] font-semibold text-[#FAF8F5]">
                Bookings per week
              </h2>
              <div className="h-[215px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekly}>
                    <defs>
                      <linearGradient id="rwBarTeal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#14B8A6" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#0F766E" stopOpacity={0.75} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#15302B" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="week" stroke="#78938C" fontSize={11} />
                    <YAxis stroke="#78938C" fontSize={11} width={32} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar dataKey="bookings" fill="url(#rwBarTeal)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[13px] text-[#9DB5AF] pt-3 border-t border-[#15302B] leading-snug">
                {bookingsInterpretation}
              </p>
            </section>

            {/* 2. Confirmation rate */}
            <section className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#0A1A17] rw-specular-rim p-5 space-y-4">
              <h2 className="font-display text-[19px] font-semibold text-[#FAF8F5]">
                Confirmation rate (%)
              </h2>
              <div className="h-[215px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weekly}>
                    <defs>
                      <linearGradient id="rwAreaMint" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#5EEAD4" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#5EEAD4" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#15302B" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="week" stroke="#78938C" fontSize={11} />
                    <YAxis stroke="#78938C" fontSize={11} domain={[60, 100]} width={32} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="confirmationRate"
                      stroke="#5EEAD4"
                      strokeWidth={2.2}
                      fill="url(#rwAreaMint)"
                      dot={{ r: 3, fill: '#5EEAD4' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[13px] text-[#9DB5AF] pt-3 border-t border-[#15302B] leading-snug">
                {confirmInterpretation}
              </p>
            </section>

            {/* 3. No-show rate */}
            <section className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#0A1A17] rw-specular-rim p-5 space-y-4">
              <h2 className="font-display text-[19px] font-semibold text-[#FAF8F5]">
                No-show rate (%)
              </h2>
              <div className="h-[215px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weekly}>
                    <defs>
                      <linearGradient id="rwAreaAmber" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FCD34D" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#FCD34D" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#15302B" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="week" stroke="#78938C" fontSize={11} />
                    <YAxis stroke="#78938C" fontSize={11} width={32} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="noShowRate"
                      stroke="#FCD34D"
                      strokeWidth={2.2}
                      fill="url(#rwAreaAmber)"
                      dot={{ r: 3, fill: '#FCD34D' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[13px] text-[#9DB5AF] pt-3 border-t border-[#15302B] leading-snug">
                {noShowInterpretation}
              </p>
            </section>

            {/* 4. Estimated revenue recovered */}
            <section className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#0A1A17] rw-specular-rim p-5 space-y-4">
              <h2 className="font-display text-[19px] font-semibold text-[#FAF8F5]">
                Estimated revenue recovered ($)
              </h2>
              <div className="h-[215px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekly}>
                    <defs>
                      <linearGradient id="rwBarMint" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#A7F3D0" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#34D399" stopOpacity={0.65} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#15302B" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="week" stroke="#78938C" fontSize={11} />
                    <YAxis stroke="#78938C" fontSize={11} width={40} />
                    <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                    <Bar dataKey="revenueRecovered" fill="url(#rwBarMint)" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[13px] text-[#9DB5AF] pt-3 border-t border-[#15302B] leading-snug">
                {revenueInterpretation}
              </p>
            </section>
          </div>

          {/* Tables */}
          <div className="grid lg:grid-cols-2 gap-5">
            <section className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1A3933]">
                <h2 className="font-display text-[18px] font-semibold text-[#FAF8F5]">
                  Top no-show patients
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-[#1A3933] font-mono text-[11px] uppercase text-[#78938C]">
                      <th className="py-2.5 px-4 font-medium">Patient</th>
                      <th className="py-2.5 px-4 font-medium">Missed</th>
                      <th className="py-2.5 px-4 font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#15302B]">
                    {data.topNoShowPatients.map((row) => (
                      <tr key={row.patientId}>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#FAF8F5]">{row.patientName}</div>
                          <div className="font-mono tabular-nums text-[11px] text-[#78938C]">{row.phone}</div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#FCA5A5]">
                          {row.noShowCount}/{row.totalVisits}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#FAF8F5]">
                          {row.noShowRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1A3933]">
                <h2 className="font-display text-[18px] font-semibold text-[#FAF8F5]">
                  Per-provider confirmation rate
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-[#1A3933] font-mono text-[11px] uppercase text-[#78938C]">
                      <th className="py-2.5 px-4 font-medium">Clinician</th>
                      <th className="py-2.5 px-4 font-medium">Bookings</th>
                      <th className="py-2.5 px-4 font-medium">Confirmed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#15302B]">
                    {data.providerStats.map((row) => (
                      <tr key={row.providerId}>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#FAF8F5]">{row.providerName}</div>
                          <div className="text-[11px] text-[#78938C]">{row.role}</div>
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#9DB5AF]">
                          {row.totalBookings}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-[#A7F3D0]">
                          {row.confirmationRate}%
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
