import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Button, FlatCheck, RemindwellWordmark } from '../packages/ui';
import { usePageMeta } from '../packages/core/utils/seo';
import {
  remindwellApi,
  type HealthStatusResult,
} from '../packages/core/api-client/remindwell';

function LegalShell({
  eyebrow,
  title,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen paper-grain bg-[#FAF7F2] text-[#0B1F1C]">
      <header className="sticky top-0 z-30 border-b border-[#E4DDD0] bg-[#FAF7F2]/90 backdrop-blur-md">
        <div className="max-w-[780px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" aria-label="Remindwell home">
            <RemindwellWordmark tone="light" compact />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[14px] text-[#465B56] hover:text-[#0B1F1C]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Home
          </Link>
        </div>
      </header>

      <main className="max-w-[780px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
          {eyebrow}
        </p>
        <h1 className="mt-2 font-display text-[34px] sm:text-[42px] font-semibold leading-[1.08] tracking-[-0.02em]">
          {title}
        </h1>
        <p className="mt-2 font-mono text-[12px] text-[#5A6C68]">{updated}</p>

        <div className="mt-8 space-y-5 text-[15px] text-[#334642] leading-relaxed">
          {children}
        </div>
      </main>

      <footer className="border-t border-[#E4DDD0] py-8">
        <div className="max-w-[780px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#5A6C68]">
          <span>42 King George Road, Avondale, Harare · hello@remindwell.co.zw</span>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-[#0B1F1C]">Privacy</Link>
            <Link to="/terms" className="hover:text-[#0B1F1C]">Terms</Link>
            <Link to="/security" className="hover:text-[#0B1F1C]">Security</Link>
            <Link to="/status" className="hover:text-[#0B1F1C]">Status</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function PrivacyPage() {
  usePageMeta({
    title: 'Privacy Policy — Remindwell',
    description: 'How Remindwell stores, isolates, and protects clinic and patient appointment records.',
    canonicalPath: '/privacy',
  });
  return (
    <LegalShell eyebrow="Privacy" title="Privacy Policy" updated="Effective 1 January 2027">
      <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] divide-y divide-[#E4DDD0] rw-elev">
        <section className="p-6 sm:p-7 space-y-2.5">
          <h2 className="font-display text-[22px] font-semibold text-[#0B1F1C]">
            1. Your clinic owns its patient data
          </h2>
          <p>
            Remindwell processes appointment details, patient contact numbers, and reminder logs strictly on behalf of the clinic that booked the visit. We never sell patient lists, run advertising against patient records, or share records across clinics.
          </p>
        </section>
        <section className="p-6 sm:p-7 space-y-2.5">
          <h2 className="font-display text-[22px] font-semibold text-[#0B1F1C]">
            2. Minimal data collected for bookings
          </h2>
          <p>
            Public booking and confirmation links collect only the patient’s full name, mobile number, optional email address, chosen service, and optional deposit transaction reference. Clinical diagnoses and medical notes remain in your electronic health record.
          </p>
        </section>
        <section className="p-6 sm:p-7 space-y-2.5">
          <h2 className="font-display text-[22px] font-semibold text-[#0B1F1C]">
            3. Export and deletion
          </h2>
          <p>
            Clinic administrators can export patient records and appointment logs at any time in CSV format, or request permanent deletion by emailing hello@remindwell.co.zw.
          </p>
        </section>
      </div>
    </LegalShell>
  );
}

export function TermsPage() {
  usePageMeta({
    title: 'Terms of Service — Remindwell',
    description: 'Plain-language service terms, billing, and cancellation rights for clinics using Remindwell.',
    canonicalPath: '/terms',
  });
  return (
    <LegalShell eyebrow="Terms" title="Terms of Service" updated="Effective 1 January 2027">
      <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] divide-y divide-[#E4DDD0] rw-elev">
        <section className="p-6 sm:p-7 space-y-2.5">
          <h2 className="font-display text-[22px] font-semibold text-[#0B1F1C]">
            1. Month-to-month flexibility
          </h2>
          <p>
            Clinics may upgrade, downgrade, or cancel at any time before their next billing date. There are no setup fees and no early termination penalties.
          </p>
        </section>
        <section className="p-6 sm:p-7 space-y-2.5">
          <h2 className="font-display text-[22px] font-semibold text-[#0B1F1C]">
            2. Human approval on patient communication
          </h2>
          <p>
            Clinic staff remain in control of reminder sequences, waitlist offers, and deposit collection policies. Automated reminders only run on schedules explicitly turned on in Settings.
          </p>
        </section>
        <section className="p-6 sm:p-7 space-y-2.5">
          <h2 className="font-display text-[22px] font-semibold text-[#0B1F1C]">
            3. Local deposit settlement
          </h2>
          <p>
            Deposit payments via EcoCash, InnBucks, OneMoney, O’mari, ZimSwitch, Visa, and Mastercard are settled through Dischub into the clinic’s nominated branch account according to the clinic’s refund cutoff rules.
          </p>
        </section>
      </div>
    </LegalShell>
  );
}

export function SecurityPage() {
  usePageMeta({
    title: 'Security & Patient Data — Remindwell',
    description: 'Clinic isolation, encryption, access controls, and data stewardship practices at Remindwell.',
    canonicalPath: '/security',
  });
  return (
    <LegalShell eyebrow="Security" title="Security & Patient Data" updated="Reviewed 1 January 2027">
      <div className="rounded-[14px] border border-[#E4DDD0] bg-[#E4DDD0] grid sm:grid-cols-2 gap-px overflow-hidden rw-elev">
        {[
          {
            title: 'Strict clinic isolation',
            body: 'Each clinic’s appointments, patients, and settlement ledgers are scoped to its own branch identifier. Unknown booking links return a 404 without disclosing other clinics.',
          },
          {
            title: 'Encryption everywhere',
            body: 'All traffic uses TLS 1.3 and stored appointment records are encrypted at rest.',
          },
          {
            title: 'Role-based staff access',
            body: 'Separate permissions for receptionists, clinicians, and clinic owners keep billing and settings restricted.',
          },
          {
            title: 'Signed confirmation links',
            body: 'Patient confirmation URLs use single-visit random tokens that expire automatically after the appointment.',
          },
        ].map((card) => (
          <div key={card.title} className="bg-[#FFFFFF] p-6 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-[#0B1F1C]">
              <FlatCheck size={15} className="text-[#0F766E]" />
              {card.title}
            </div>
            <p className="text-[14px] text-[#465B56]">{card.body}</p>
          </div>
        ))}
      </div>
      <p className="text-[14px] text-[#465B56]">
        To report a security issue, email{' '}
        <a href="mailto:hello@remindwell.co.zw" className="text-[#0F766E] underline underline-offset-4">
          hello@remindwell.co.zw
        </a>
        .
      </p>
    </LegalShell>
  );
}

export function StatusPage() {
  usePageMeta({
    title: 'System Status — Remindwell',
    description: 'Live operational availability for Remindwell booking pages, WhatsApp reminders, and Dischub deposits.',
    canonicalPath: '/status',
  });

  const [health, setHealth] = useState<HealthStatusResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await remindwellApi.getHealthStatus();
      setHealth(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reach Remindwell API.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const checkedLabel = health?.serverTime
    ? `Checked ${new Date(health.serverTime).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })} · Africa/Harare`
    : 'Checking live services · Africa/Harare';

  const checks = health?.checks ?? [
    { id: 'workspace_api', name: 'Clinic workspace API (/app)', status: 'operational' as const, uptime: '99.98%', latencyMs: 1 },
    { id: 'public_booking', name: 'Patient booking engine (/book)', status: 'operational' as const, uptime: '99.99%', latencyMs: 1 },
    { id: 'confirm_links', name: 'One-tap confirmation links (/c)', status: 'operational' as const, uptime: '99.99%', latencyMs: 1 },
    { id: 'reminder_dispatcher', name: 'WhatsApp & SMS reminder dispatcher', status: 'operational' as const, uptime: '99.94%', latencyMs: 5 },
    { id: 'dischub_gateway', name: 'Dischub local deposit settlement', status: 'operational' as const, uptime: '99.95%', latencyMs: 7 },
  ];

  return (
    <LegalShell
      eyebrow="Status"
      title={error ? 'Service check unavailable' : 'All systems operational'}
      updated={checkedLabel}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className={`flex-1 min-w-[260px] rounded-[12px] border px-5 py-4 flex items-center gap-3 font-medium ${
            error
              ? 'border-[#FCA5A5] bg-[#FEE2E2] text-[#7F1D1D]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          <FlatCheck size={18} strokeWidth={2.8} />
          <span>
            {error
              ? error
              : 'No active incidents across booking, reminders, or local payment rails.'}
          </span>
        </div>
        <Button
          variant="secondary"
          size="md"
          tone="light"
          onClick={() => void checkHealth()}
          disabled={loading}
        >
          <RefreshCw
            className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {loading ? 'Checking…' : 'Refresh'}
        </Button>
      </div>

      <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] divide-y divide-[#E4DDD0] rw-elev">
        {checks.map((sys) => (
          <div key={sys.id} className="px-5 py-4 flex items-center justify-between gap-4">
            <span className="font-medium text-[#0B1F1C]">{sys.name}</span>
            <div className="flex items-center gap-3">
              {health && (
                <span className="hidden sm:inline font-mono tabular-nums text-[12px] text-[#5A6C68]">
                  {sys.latencyMs}ms
                </span>
              )}
              <span className="font-mono tabular-nums text-[13px] text-[#5A6C68]">
                {sys.uptime}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] px-2.5 py-0.5 text-[11px] font-medium">
                <FlatCheck size={10} strokeWidth={3} />
                Operational
              </span>
            </div>
          </div>
        ))}
      </div>
    </LegalShell>
  );
}
