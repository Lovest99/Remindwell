import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  Calculator,
  CheckSquare,
  Copy,
  Download,
  FileText,
  Layers,
  Play,
  Printer,
  Search,
  ShieldCheck,
  Square,
  Terminal,
} from 'lucide-react';
import { RW_CONTENT_SWAP, RW_SPRING_SNAPPY } from '../../packages/ui/motion';
import type {
  AppointmentStatus,
  Branch,
  DischubConfig,
  Provider,
  ProviderAvailability,
  ReminderStep,
  Service,
} from '../../packages/core/schemas/remindwell';
import {
  API_ENDPOINTS,
  ARCHITECTURE_NODES,
  FRONT_DESK_SOP,
  MARKETING_METRICS,
  PRICING_MATRIX,
  STATUS_LIFECYCLE,
  type ClinicDocContext,
} from '../../packages/core/docs/systemDocsData';
import {
  downloadClinicOpsManualPdf,
  downloadMarketingBrochurePdf,
  downloadPatientCounterPosterPdf,
  downloadSystemManualPdf,
} from '../../packages/core/utils/pdfDocs';
import { formatCurrency, getTodayISO } from '../../packages/core/utils/format';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  DISCHUB_METHODS,
  FlatCheck,
  PaymentMethodLogo,
  StatusPill,
  TextInput,
  useToast,
} from '../../packages/ui';

type ChapterKey =
  | 'architecture'
  | 'operations'
  | 'booking'
  | 'payments'
  | 'api'
  | 'marketing';

const CHAPTERS: Array<{ key: ChapterKey; num: string; title: string; keywords: string }> = [
  {
    key: 'architecture',
    num: '01',
    title: 'Architecture & Security',
    keywords: 'architecture multi-tenant isolation security handshake sla topology',
  },
  {
    key: 'operations',
    num: '02',
    title: 'Front-Desk SOP Manual',
    keywords: 'sop reception manual morning triage backfill status workflow shortcut keyboard',
  },
  {
    key: 'booking',
    num: '03',
    title: 'Patient Booking & Reminders',
    keywords: 'booking whatsapp sms email fallback cadence patient portal confirm token',
  },
  {
    key: 'payments',
    num: '04',
    title: 'Dischub Deposits & Cash-Up',
    keywords: 'dischub ecocash innbucks onemoney omari zimswitch visa refund settlement fee',
  },
  {
    key: 'api',
    num: '05',
    title: 'Endpoints & Live Inspector',
    keywords: 'api rest endpoint curl json slots handshake health test',
  },
  {
    key: 'marketing',
    num: '06',
    title: 'Marketing Brochure & ROI',
    keywords: 'marketing brochure pdf roi calculator pricing plans starter growth enterprise demo',
  },
];

interface SystemDocumentationPanelProps {
  branch: Branch;
  services: Service[];
  providers: Provider[];
  availability: ProviderAvailability[];
  reminders: ReminderStep[];
  dischub: DischubConfig | null;
}

export function SystemDocumentationPanel({
  branch,
  services,
  providers,
  availability,
  reminders,
  dischub,
}: SystemDocumentationPanelProps) {
  const { showToast } = useToast();
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://remindwell.co.zw';

  const docContext: ClinicDocContext = useMemo(
    () => ({
      branch,
      services,
      providers,
      availability,
      reminders,
      dischub,
      origin,
    }),
    [branch, services, providers, availability, reminders, dischub, origin]
  );

  const [chapter, setChapter] = useState<ChapterKey>('architecture');
  const [searchQuery, setSearchQuery] = useState('');

  // Chapter 1: Interactive architecture node selection
  const [selectedNodeId, setSelectedNodeId] = useState<string>(ARCHITECTURE_NODES[0].id);

  // Chapter 2: Interactive SOP window & status simulator
  const [sopKey, setSopKey] = useState<'opening' | 'daytime' | 'triage' | 'cashup'>('opening');
  const [simStatus, setSimStatus] = useState<AppointmentStatus>('booked');

  // Chapter 4: Interactive Dischub settlement calculator
  const [calcDepositUsd, setCalcDepositUsd] = useState('25');

  // Chapter 5: Live API explorer
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>(API_ENDPOINTS[0].id);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiResponseText, setApiResponseText] = useState<string | null>(null);
  const [apiStatusCode, setApiStatusCode] = useState<number | null>(null);

  // Chapter 6: Interactive clinic ROI calculator
  const [roiNoShowsPerWeek, setRoiNoShowsPerWeek] = useState(10);
  const [roiVisitValueUsd, setRoiVisitValueUsd] = useState(55);

  // Go-live manual verification ticks
  const [manualChecks, setManualChecks] = useState<Record<string, boolean>>({
    posterPrinted: false,
    whatsappTested: true,
    cashupVerified: false,
  });

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CHAPTERS;
    return CHAPTERS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.keywords.toLowerCase().includes(q) ||
        c.num.includes(q)
    );
  }, [searchQuery]);

  const activeNode =
    ARCHITECTURE_NODES.find((n) => n.id === selectedNodeId) ?? ARCHITECTURE_NODES[0];
  const activeSop = FRONT_DESK_SOP.find((w) => w.key === sopKey) ?? FRONT_DESK_SOP[0];
  const activeLifecycle = STATUS_LIFECYCLE[simStatus];
  const activeEndpoint =
    API_ENDPOINTS.find((e) => e.id === selectedEndpointId) ?? API_ENDPOINTS[0];

  const resolvedEndpointPath = useMemo(() => {
    const firstServiceSlug = services[0]?.slug ?? 'gp-consultation';
    return activeEndpoint.pathTemplate
      .replace('{branchSlug}', branch.slug)
      .replace('{serviceSlug}', firstServiceSlug)
      .replace('{today}', getTodayISO());
  }, [activeEndpoint.pathTemplate, branch.slug, services]);

  // Financial math for Chapter 4 calculator
  const depositCents = Math.max(0, Math.round((Number(calcDepositUsd) || 0) * 100));
  const gatewayFeeCents = Math.round(depositCents * 0.025);
  const netSettlementCents = Math.max(0, depositCents - gatewayFeeCents);

  // ROI math for Chapter 6 calculator (-64% no-show reduction benchmark)
  const preventedWeekly = Math.max(1, Math.round(roiNoShowsPerWeek * 0.64));
  const recoveredMonthlyUsd = Math.round(preventedWeekly * 4.3 * roiVisitValueUsd);
  const recoveredAnnualUsd = recoveredMonthlyUsd * 12;

  const onboardingChecklist = [
    {
      id: 'branchSlug',
      label: `Public booking link active (/book/${branch.slug})`,
      done: Boolean(branch.slug && branch.name),
      auto: true,
    },
    {
      id: 'servicesCount',
      label: `Active services published (${services.length} configured)`,
      done: services.length > 0,
      auto: true,
    },
    {
      id: 'providersCount',
      label: `Clinician roster active (${providers.length} clinicians)`,
      done: providers.length > 0,
      auto: true,
    },
    {
      id: 'remindersActive',
      label: `Automated WhatsApp / SMS cadences enabled (${reminders.filter((r) => r.enabled).length}/3 active)`,
      done: reminders.some((r) => r.enabled),
      auto: true,
    },
    {
      id: 'dischubActive',
      label: `Dischub local payment rails enabled (${dischub?.enabledMethods.length ?? 0} methods)`,
      done: Boolean(dischub?.enabled && dischub.enabledMethods.length > 0),
      auto: true,
    },
    {
      id: 'whatsappTested',
      label: 'Send a live WhatsApp confirmation link test to reception handset',
      done: Boolean(manualChecks.whatsappTested),
      auto: false,
    },
    {
      id: 'posterPrinted',
      label: 'Download & display Patient Counter Booking Poster PDF at front desk',
      done: Boolean(manualChecks.posterPrinted),
      auto: false,
    },
    {
      id: 'cashupVerified',
      label: 'Verify 17:00 Dischub settlement & deposit refund workflow',
      done: Boolean(manualChecks.cashupVerified),
      auto: false,
    },
  ];

  const completedChecklistCount = onboardingChecklist.filter((c) => c.done).length;

  const handleDownloadPdf = (kind: 'system' | 'ops' | 'marketing' | 'poster') => {
    try {
      if (kind === 'system') {
        downloadSystemManualPdf(docContext);
        showToast('System Documentation PDF downloaded.', 'success');
      } else if (kind === 'ops') {
        downloadClinicOpsManualPdf(docContext);
        showToast('Front-Desk SOP Manual PDF downloaded.', 'success');
      } else if (kind === 'marketing') {
        downloadMarketingBrochurePdf(docContext);
        showToast('Marketing & ROI Brochure PDF downloaded.', 'success');
      } else {
        downloadPatientCounterPosterPdf(docContext);
        setManualChecks((prev) => ({ ...prev, posterPrinted: true }));
        showToast('Patient Counter Poster PDF downloaded.', 'success');
      }
    } catch {
      showToast('Could not generate PDF file. Please try again.', 'error');
    }
  };

  const handleDownloadBundle = () => {
    downloadSystemManualPdf(docContext);
    window.setTimeout(() => downloadClinicOpsManualPdf(docContext), 220);
    window.setTimeout(() => downloadMarketingBrochurePdf(docContext), 440);
    window.setTimeout(() => downloadPatientCounterPosterPdf(docContext), 660);
    setManualChecks((prev) => ({ ...prev, posterPrinted: true }));
    showToast('Downloading all 4 Remindwell PDF packs.', 'success');
  };

  const handleTestLiveEndpoint = async () => {
    setApiLoading(true);
    setApiResponseText(null);
    setApiStatusCode(null);
    try {
      const res = await fetch(resolvedEndpointPath, { cache: 'no-store' });
      setApiStatusCode(res.status);
      const data = await res.json();
      setApiResponseText(JSON.stringify(data, null, 2));
    } catch (err) {
      setApiResponseText(
        err instanceof Error ? err.message : 'Unable to execute live endpoint check.'
      );
    } finally {
      setApiLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Bundle Download */}
      <div className="rw-gloss-card rounded-[12px] border border-[#225C50] bg-gradient-to-br from-[#10332C] via-[#0D2722] to-[#081916] rw-specular-rim p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-[680px]">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5EEAD4]">
            Interactive System Manual & PDF Library · {branch.name}
          </div>
          <h2 className="font-display text-[22px] sm:text-[26px] font-semibold text-[#FAF8F5] leading-snug">
            Everything reception, clinicians, and partners need in one place.
          </h2>
          <p className="text-[13px] text-[#9DB5AF] leading-relaxed">
            Every PDF below automatically reflects your live branch slug, active clinician roster, services, WhatsApp cadence, and enabled Dischub payment rails.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            size="sm"
            tone="dark"
            variant="secondary"
            onClick={() => window.print()}
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print view
          </Button>
          <Button
            size="sm"
            tone="dark"
            variant="mint"
            onClick={handleDownloadBundle}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download all 4 PDFs
          </Button>
        </div>
      </div>

      {/* Downloadable PDF Cards Grid */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {[
          {
            key: 'system' as const,
            title: 'System Documentation',
            meta: '6 pages · Technical & Architecture',
            desc: 'Three-surface architecture, tenant isolation, REST endpoints, reminder rules, and live branch config.',
            cta: 'Download System PDF',
          },
          {
            key: 'ops' as const,
            title: 'Reception SOP Manual',
            meta: '4 pages · Front-Desk Playbook',
            desc: 'Daily 07:50–17:00 checklist, status transitions, backfill playbook, and ⌘K command shortcuts.',
            cta: 'Download Ops SOP PDF',
          },
          {
            key: 'marketing' as const,
            title: 'Marketing & ROI Brochure',
            meta: '5 pages · Clinic Growth Pack',
            desc: 'Harare & Bulawayo no-show benchmarks, ROI math, Dischub payment rails, pricing matrix, and 7-day rollout.',
            cta: 'Download Marketing PDF',
          },
          {
            key: 'poster' as const,
            title: 'Patient Counter Poster',
            meta: '1–2 pages · Printable Desk Sheet',
            desc: `Direct booking link (/book/${branch.slug}), step-by-step instructions, fee table, and accepted deposit rails.`,
            cta: 'Download Poster PDF',
          },
        ].map((doc) => (
          <div
            key={doc.key}
            className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#091916] rw-specular-rim p-4 sm:p-5 flex flex-col justify-between gap-4 transition-transform duration-150 hover:-translate-y-0.5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#5EEAD4]">
                  {doc.meta}
                </span>
                <FileText className="w-4 h-4 text-[#78938C] shrink-0" aria-hidden="true" />
              </div>
              <h3 className="font-display text-[18px] font-semibold text-[#FAF8F5] mt-2">
                {doc.title}
              </h3>
              <p className="text-[12px] text-[#9DB5AF] leading-relaxed mt-1.5">
                {doc.desc}
              </p>
            </div>
            <Button
              size="sm"
              tone="dark"
              variant={doc.key === 'marketing' ? 'mint' : 'secondary'}
              fullWidth
              onClick={() => handleDownloadPdf(doc.key)}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {doc.cta}
            </Button>
          </div>
        ))}
      </div>

      {/* Interactive Documentation Reader */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left Navigation + Search + Readiness */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim p-4 space-y-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#78938C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search manual, SOP, API…"
                aria-label="Search documentation chapters"
                className="w-full h-10 rounded-[8px] border border-[#1E4039] bg-[#071412] pl-9 pr-3 text-[13px] text-[#FAF8F5] placeholder:text-[#647E78] focus:outline-none focus:border-[#5EEAD4]"
              />
            </div>

            <nav aria-label="Documentation chapters" className="space-y-1">
              {filteredChapters.length === 0 ? (
                <p className="text-[12px] text-[#78938C] py-2 px-2">
                  No chapters match “{searchQuery}”.
                </p>
              ) : (
                filteredChapters.map((item) => {
                  const active = chapter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setChapter(item.key)}
                      className={`relative w-full rounded-[8px] px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'text-[#FAF8F5]'
                          : 'text-[#C5DAD5] hover:bg-[#071412]/80'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="doc-chapter-active"
                          transition={RW_SPRING_SNAPPY}
                          className="absolute inset-0 rounded-[8px] bg-gradient-to-b from-[#138A80] to-[#0F766E] border border-[#22A89C] rw-gloss-btn"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono tabular-nums text-[11px] ${
                            active ? 'text-[#A7F3D0]' : 'text-[#5EEAD4]'
                          }`}
                        >
                          {item.num}
                        </span>
                        <span className="text-[13px] font-medium truncate">
                          {item.title}
                        </span>
                      </span>
                      <BookOpen
                        className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-[#FAF8F5]' : 'text-[#647E78]'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })
              )}
            </nav>
          </div>

          {/* Interactive Go-Live Readiness Checklist */}
          <div className="rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                Clinic readiness
              </span>
              <span className="font-mono tabular-nums text-[12px] text-[#A7F3D0]">
                {completedChecklistCount}/{onboardingChecklist.length} complete
              </span>
            </div>
            <div className="h-1.5 w-full rounded-[4px] bg-[#071412] overflow-hidden">
              <motion.div
                className="h-full w-full origin-left bg-[#5EEAD4]"
                initial={false}
                animate={{
                  scaleX: completedChecklistCount / Math.max(1, onboardingChecklist.length),
                }}
                transition={RW_SPRING_SNAPPY}
              />
            </div>

            <div className="divide-y divide-[#15302B]">
              {onboardingChecklist.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.auto}
                  onClick={() =>
                    !item.auto &&
                    setManualChecks((prev) => ({
                      ...prev,
                      [item.id]: !prev[item.id],
                    }))
                  }
                  className={`w-full py-2.5 flex items-start gap-2.5 text-left text-[12px] ${
                    item.auto ? 'cursor-default' : 'cursor-pointer hover:text-[#FAF8F5]'
                  }`}
                >
                  {item.done ? (
                    <CheckSquare
                      className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="w-4 h-4 text-[#647E78] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={
                      item.done ? 'text-[#E2ECE9]' : 'text-[#9DB5AF]'
                    }
                  >
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Interactive Chapter Workspace */}
        <section className="lg:col-span-8 rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim p-5 sm:p-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={chapter}
              variants={RW_CONTENT_SWAP}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="space-y-5"
            >
          {/* CHAPTER 01: ARCHITECTURE & SECURITY */}
          {chapter === 'architecture' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#15302B]">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                    Chapter 01 · System Architecture
                  </span>
                  <h3 className="font-display text-[22px] font-semibold text-[#FAF8F5] mt-1">
                    Three-surface clinical architecture & isolation
                  </h3>
                </div>
                <Button
                  size="sm"
                  tone="dark"
                  variant="secondary"
                  onClick={() => handleDownloadPdf('system')}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export System PDF
                </Button>
              </div>

              <p className="text-[14px] text-[#C5DAD5] leading-relaxed">
                Select any system surface below to inspect its exact route contract, performance budget, and tenant-isolation boundary for <span className="text-[#FAF8F5] font-medium">{branch.name}</span>.
              </p>

              {/* Clickable topology nodes */}
              <div className="grid sm:grid-cols-2 gap-2.5">
                {ARCHITECTURE_NODES.map((node) => {
                  const selected = node.id === activeNode.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`rounded-[10px] border p-4 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0D352D] border-[#195346]'
                          : 'bg-[#071412] border-[#1A3933] hover:border-[#275149]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-[#5EEAD4]">
                          {node.route}
                        </span>
                        <Layers className="w-3.5 h-3.5 text-[#78938C]" aria-hidden="true" />
                      </div>
                      <div className="text-[15px] font-semibold text-[#FAF8F5] mt-1.5">
                        {node.label}
                      </div>
                      <div className="font-mono text-[11px] text-[#9DB5AF] mt-1">
                        {node.sla}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active node inspector */}
              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold text-[#FAF8F5]">
                    {activeNode.label}
                  </span>
                  <span className="font-mono text-[12px] text-[#A7F3D0]">
                    Audience: {activeNode.audience}
                  </span>
                </div>
                <p className="text-[13px] text-[#C5DAD5] leading-relaxed">
                  {activeNode.summary}
                </p>
                <div className="pt-2 border-t border-[#15302B] space-y-1.5">
                  {activeNode.controls.map((ctrl) => (
                    <div key={ctrl} className="flex items-start gap-2 text-[13px] text-[#FAF8F5]">
                      <FlatCheck size={13} className="text-[#5EEAD4] mt-0.5 shrink-0" />
                      <span>{ctrl}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Security guarantees */}
              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-5 grid sm:grid-cols-2 gap-4">
                {[
                  {
                    title: 'Signed Tenant Session',
                    body: 'Every workspace API call pairs an in-memory Bearer token signed via HMAC-SHA256 with X-Remindwell-Tenant verification.',
                  },
                  {
                    title: 'Zero Cross-Branch Leakage',
                    body: 'Unknown branch slugs (/book/other) and foreign confirmation tokens return strict HTTP 404.',
                  },
                ].map((sec) => (
                  <div key={sec.title} className="space-y-1">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#A7F3D0]">
                      <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {sec.title}
                    </div>
                    <p className="text-[12px] text-[#9DB5AF] leading-relaxed">{sec.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CHAPTER 02: FRONT-DESK SOP MANUAL */}
          {chapter === 'operations' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#15302B]">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                    Chapter 02 · Front-Desk SOP Manual
                  </span>
                  <h3 className="font-display text-[22px] font-semibold text-[#FAF8F5] mt-1">
                    Daily reception rhythm & status rules
                  </h3>
                </div>
                <Button
                  size="sm"
                  tone="dark"
                  variant="secondary"
                  onClick={() => handleDownloadPdf('ops')}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export SOP PDF
                </Button>
              </div>

              {/* Time of Day shift switcher */}
              <div className="flex flex-wrap gap-2">
                {FRONT_DESK_SOP.map((win) => (
                  <button
                    key={win.key}
                    type="button"
                    onClick={() => setSopKey(win.key)}
                    className={`rounded-[8px] border px-3.5 py-2 text-left cursor-pointer transition-colors ${
                      sopKey === win.key
                        ? 'bg-[#0F766E] border-[#19998E] text-[#FAF8F5]'
                        : 'bg-[#071412] border-[#1A3933] text-[#9DB5AF] hover:text-[#FAF8F5]'
                    }`}
                  >
                    <div className="font-mono tabular-nums text-[11px] opacity-85">
                      {win.time}
                    </div>
                    <div className="text-[13px] font-semibold">{win.title}</div>
                  </button>
                ))}
              </div>

              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[16px] font-semibold text-[#FAF8F5]">
                    {activeSop.time} · {activeSop.title}
                  </div>
                  <span className="font-mono text-[12px] text-[#5EEAD4]">
                    Owner: {activeSop.owner}
                  </span>
                </div>
                <p className="text-[13px] text-[#A7F3D0]">{activeSop.objective}</p>
                <ol className="space-y-2 pt-2 border-t border-[#15302B]">
                  {activeSop.steps.map((step, idx) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 text-[13px] text-[#E2ECE9] leading-relaxed"
                    >
                      <span className="font-mono tabular-nums text-[11px] text-[#5EEAD4] mt-0.5">
                        0{idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Interactive Status Lifecycle Simulator */}
              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-5 space-y-3">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                  Interactive status lifecycle reference
                </div>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(STATUS_LIFECYCLE) as AppointmentStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSimStatus(st)}
                      className={`rounded-[8px] border px-3 py-1.5 text-[12px] font-medium cursor-pointer transition-colors ${
                        simStatus === st
                          ? 'bg-[#0D352D] border-[#5EEAD4] text-[#FAF8F5]'
                          : 'bg-[#0C1E1B] border-[#1A3933] text-[#9DB5AF] hover:text-[#FAF8F5]'
                      }`}
                    >
                      {STATUS_LIFECYCLE[st].label}
                    </button>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#15302B] space-y-2 text-[13px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusPill status={simStatus} />
                    <span className="font-mono text-[11px] text-[#9DB5AF]">
                      {activeLifecycle.backfillTriggered
                        ? 'Slot enters reception backfill queue'
                        : 'Chair stays reserved'}
                    </span>
                  </div>
                  <p className="text-[#E2ECE9]">{activeLifecycle.meaning}</p>
                  <p className="text-[#9DB5AF]">
                    <span className="text-[#5EEAD4] font-medium">Automation:</span>{' '}
                    {activeLifecycle.patientNotice}
                  </p>
                  {activeLifecycle.nextActions.length > 0 && (
                    <p className="font-mono text-[12px] text-[#A7F3D0]">
                      Allowed next states:{' '}
                      {activeLifecycle.nextActions
                        .map((a) => STATUS_LIFECYCLE[a].label)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CHAPTER 03: PATIENT BOOKING & REMINDERS */}
          {chapter === 'booking' && (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#15302B]">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                  Chapter 03 · Live Branch Booking & Reminders
                </span>
                <h3 className="font-display text-[22px] font-semibold text-[#FAF8F5] mt-1">
                  Patient journey & automated WhatsApp sequence
                </h3>
              </div>

              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] uppercase text-[#78938C]">
                    Live Patient Portal URL
                  </div>
                  <div className="font-mono text-[13px] text-[#A7F3D0] truncate mt-0.5">
                    {origin}/book/{branch.slug}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    tone="dark"
                    variant="secondary"
                    onClick={async () => {
                      await navigator.clipboard.writeText(`${origin}/book/${branch.slug}`);
                      showToast('Booking link copied.', 'success');
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </Button>
                  <Link
                    to={`/book/${branch.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0F766E] px-3 py-2 text-[12px] font-medium text-[#FAF8F5] hover:bg-[#148F85]"
                  >
                    Open portal
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Active clinic reminder sequences */}
              <div className="space-y-2.5">
                <div className="text-[14px] font-semibold text-[#FAF8F5]">
                  Active reminder sequences for {branch.name}
                </div>
                {reminders.map((step) => (
                  <div
                    key={step.key}
                    className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[#FAF8F5]">
                        {step.label}
                      </span>
                      <span
                        className={`font-mono text-[11px] uppercase ${
                          step.enabled ? 'text-[#5EEAD4]' : 'text-[#78938C]'
                        }`}
                      >
                        {step.enabled ? 'Enabled' : 'Paused'} ·{' '}
                        {step.channelOrder.map((c) => c.toUpperCase()).join(' → ')}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#9DB5AF]">{step.description}</p>
                    <div className="rounded-[8px] border border-[#15302B] bg-[#0C1E1B] px-3 py-2 font-mono text-[12px] text-[#E2ECE9]">
                      {step.templates.whatsapp}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CHAPTER 04: DISCHUB PAYMENTS & SETTLEMENT */}
          {chapter === 'payments' && (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#15302B]">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                  Chapter 04 · Dischub Local Deposits
                </span>
                <h3 className="font-display text-[22px] font-semibold text-[#FAF8F5] mt-1">
                  Supported Zimbabwe payment rails & settlement math
                </h3>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {ALL_DISCHUB_METHOD_IDS.map((m) => {
                  const meta = DISCHUB_METHODS[m];
                  const active = dischub?.enabledMethods.includes(m) ?? false;
                  return (
                    <div
                      key={m}
                      className={`rounded-[10px] border p-3 flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-[#0D352D] border-[#195346]'
                          : 'bg-[#071412] border-[#1A3933] opacity-65'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PaymentMethodLogo method={m} size="sm" />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[#FAF8F5] truncate">
                            {meta.name}
                          </div>
                          <div className="text-[11px] text-[#9DB5AF] truncate">
                            {meta.shortDesc}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#A7F3D0] shrink-0">
                        {active ? 'Active' : 'Off'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Interactive Settlement Calculator */}
              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-5 space-y-4">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-[#FAF8F5]">
                  <Calculator className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
                  Deposit Fee & Settlement Estimator ({dischub?.settlementCurrency ?? 'USD'})
                </div>
                <div className="grid sm:grid-cols-4 gap-3 items-end">
                  <TextInput
                    label="Deposit amount ($)"
                    type="number"
                    min={1}
                    max={5000}
                    value={calcDepositUsd}
                    onChange={(e) => setCalcDepositUsd(e.target.value)}
                  />
                  <div className="rounded-[8px] border border-[#1A3933] bg-[#0C1E1B] p-3">
                    <div className="text-[11px] text-[#78938C]">Gateway fee (2.5%)</div>
                    <div className="font-mono tabular-nums text-[16px] font-semibold text-[#FCD34D] mt-0.5">
                      {formatCurrency(gatewayFeeCents)}
                    </div>
                  </div>
                  <div className="rounded-[8px] border border-[#195346] bg-[#0D352D] p-3 sm:col-span-2">
                    <div className="text-[11px] text-[#A7F3D0]">
                      Net settled to {dischub?.settlementAccount ?? 'Clinic Account'}
                    </div>
                    <div className="font-mono tabular-nums text-[18px] font-semibold text-[#FAF8F5] mt-0.5">
                      {formatCurrency(netSettlementCents)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* CHAPTER 05: LIVE API & ENDPOINT INSPECTOR */}
          {chapter === 'api' && (
            <div className="space-y-5">
              <div className="pb-4 border-b border-[#15302B]">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                  Chapter 05 · Live Endpoints & Inspector
                </span>
                <h3 className="font-display text-[22px] font-semibold text-[#FAF8F5] mt-1">
                  Test live API endpoints against {branch.name}
                </h3>
              </div>

              <div className="space-y-2">
                {API_ENDPOINTS.map((ep) => {
                  const selected = ep.id === activeEndpoint.id;
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => {
                        setSelectedEndpointId(ep.id);
                        setApiResponseText(null);
                        setApiStatusCode(null);
                      }}
                      className={`w-full rounded-[10px] border p-3.5 text-left transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        selected
                          ? 'bg-[#0D352D] border-[#195346]'
                          : 'bg-[#071412] border-[#1A3933] hover:border-[#275149]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[12px] text-[#A7F3D0] truncate">
                          <span className="text-[#5EEAD4] font-semibold mr-2">{ep.method}</span>
                          {ep.pathTemplate}
                        </div>
                        <div className="text-[12px] text-[#9DB5AF] mt-0.5">
                          {ep.description}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#78938C] shrink-0">
                        {ep.scope}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[12px] text-[#FAF8F5] min-w-0">
                    <Terminal className="w-4 h-4 text-[#5EEAD4] shrink-0" aria-hidden="true" />
                    <span className="truncate">{resolvedEndpointPath}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      tone="dark"
                      variant="secondary"
                      onClick={async () => {
                        await navigator.clipboard.writeText(
                          `curl -s "${origin}${resolvedEndpointPath}"`
                        );
                        showToast('cURL command copied.', 'success');
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy cURL
                    </Button>
                    <Button
                      size="sm"
                      tone="dark"
                      variant="mint"
                      disabled={apiLoading}
                      onClick={() => void handleTestLiveEndpoint()}
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      {apiLoading ? 'Running…' : 'Run live GET'}
                    </Button>
                  </div>
                </div>
                <p className="text-[12px] text-[#9DB5AF]">{activeEndpoint.notes}</p>

                {apiResponseText && (
                  <div className="space-y-1.5">
                    <div className="font-mono text-[11px] text-[#5EEAD4]">
                      HTTP {apiStatusCode ?? 200} · Live JSON response
                    </div>
                    <pre className="max-h-[260px] overflow-auto rounded-[8px] border border-[#15302B] bg-[#0C1E1B] p-3 font-mono text-[11px] text-[#D1FAE5] leading-relaxed">
                      {apiResponseText}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CHAPTER 06: MARKETING BROCHURE & ROI KIT */}
          {chapter === 'marketing' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#15302B]">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                    Chapter 06 · Marketing Pack & ROI Estimator
                  </span>
                  <h3 className="font-display text-[22px] font-semibold text-[#FAF8F5] mt-1">
                    Clinic growth brochure, benchmarks & demo booking
                  </h3>
                </div>
                <Button
                  size="sm"
                  tone="dark"
                  variant="mint"
                  onClick={() => handleDownloadPdf('marketing')}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download Marketing PDF
                </Button>
              </div>

              {/* Verified Benchmarks */}
              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#15302B]">
                {MARKETING_METRICS.map((m) => (
                  <div key={m.label} className="p-3.5">
                    <div className="font-mono tabular-nums text-[22px] font-semibold text-[#A7F3D0]">
                      {m.value}
                    </div>
                    <div className="text-[11px] text-[#9DB5AF] mt-1">{m.label}</div>
                  </div>
                ))}
              </div>

              {/* Interactive Clinic ROI Estimator */}
              <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-5 space-y-4">
                <div className="text-[14px] font-semibold text-[#FAF8F5]">
                  Clinic ROI Simulator (based on -64% no-show reduction)
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-[12px] text-[#C5DAD5]">
                      <span>Current missed slots / week</span>
                      <span className="font-mono tabular-nums text-[#5EEAD4]">
                        {roiNoShowsPerWeek} visits/wk
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={30}
                      value={roiNoShowsPerWeek}
                      onChange={(e) => setRoiNoShowsPerWeek(Number(e.target.value))}
                      className="w-full accent-[#5EEAD4] cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-[12px] text-[#C5DAD5]">
                      <span>Average consultation fee (USD)</span>
                      <span className="font-mono tabular-nums text-[#5EEAD4]">
                        ${roiVisitValueUsd}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={25}
                      max={200}
                      step={5}
                      value={roiVisitValueUsd}
                      onChange={(e) => setRoiVisitValueUsd(Number(e.target.value))}
                      className="w-full accent-[#5EEAD4] cursor-pointer"
                    />
                  </label>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 pt-2 border-t border-[#15302B]">
                  <div>
                    <div className="text-[11px] text-[#78938C]">Chairs saved / week</div>
                    <div className="font-mono tabular-nums text-[20px] font-semibold text-[#FAF8F5]">
                      {preventedWeekly} slots
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#78938C]">Estimated monthly recovery</div>
                    <div className="font-mono tabular-nums text-[20px] font-semibold text-[#5EEAD4]">
                      ${recoveredMonthlyUsd.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#78938C]">Projected annual impact</div>
                    <div className="font-mono tabular-nums text-[20px] font-semibold text-[#A7F3D0]">
                      ${recoveredAnnualUsd.toLocaleString()}/yr
                    </div>
                  </div>
                </div>
              </div>

              {/* Pricing overview + Demo CTA */}
              <div className="overflow-x-auto rounded-[10px] border border-[#1A3933] bg-[#071412]">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-[#1A3933] font-mono text-[11px] uppercase text-[#78938C]">
                      <th className="py-2.5 px-3.5 font-medium">Plan</th>
                      <th className="py-2.5 px-3.5 font-medium">Annual Rate</th>
                      <th className="py-2.5 px-3.5 font-medium">Scope</th>
                      <th className="py-2.5 px-3.5 font-medium">Dischub Rails</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#15302B]">
                    {PRICING_MATRIX.map((p) => (
                      <tr key={p.plan}>
                        <td className="py-2.5 px-3.5 font-semibold text-[#FAF8F5]">
                          {p.plan}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-[#5EEAD4]">{p.annual}</td>
                        <td className="py-2.5 px-3.5 text-[#C5DAD5]">
                          {p.branches} · {p.clinicians}
                        </td>
                        <td className="py-2.5 px-3.5 text-[#9DB5AF]">{p.rails}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[12px] text-[#9DB5AF]">
                  Share the Marketing PDF with branch partners or book a tailored walkthrough.
                </span>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    tone="dark"
                    variant="secondary"
                    onClick={() => handleDownloadPdf('marketing')}
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Download Marketing PDF
                  </Button>
                  <Link
                    to="/demo"
                    className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#A7F3D0] px-3.5 py-2 text-[12px] font-semibold text-[#071412] hover:bg-[#6EE7B7]"
                  >
                    Open Demo Booking Form
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          )}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>
    </div>
  );
}
