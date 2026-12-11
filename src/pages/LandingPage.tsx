import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Download,
  Menu,
  Play,
  Shield,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  buttonClasses,
  DischubLogo,
  Drawer,
  FlatCheck,
  PaymentMethodLogo,
  RemindwellWordmark,
} from '../packages/ui';
import {
  RW_CONTENT_SWAP,
  RW_QUICK_TRANSITION,
  RW_SPRING,
  RW_SPRING_SNAPPY,
} from '../packages/ui/motion';
import { usePageMeta } from '../packages/core/utils/seo';
import { downloadMarketingBrochurePdf } from '../packages/core/utils/pdfDocs';
import { DemoBookingScheduler } from '../components/marketing/DemoBookingScheduler';

interface DemoProposal {
  id: string;
  headline: string;
  detail: string;
  reason: string;
  actionLabel: string;
  draft: string;
  status: 'proposed' | 'approved' | 'dismissed';
}

const INITIAL_ASSISTANT_PROPOSALS: DemoProposal[] = [
  {
    id: 'unconfirmed',
    headline: '3 patients unconfirmed for tomorrow. Send WhatsApp reminders?',
    detail: 'Rutendo Mashingaidze · Tinashe Gumbo · Chipo Marufu',
    reason: 'Unconfirmed visits cancel late 4x more often than confirmed visits.',
    actionLabel: 'Send reminders',
    draft:
      'Hi {{name}}, please confirm your visit at Avondale Medical tomorrow at {{time}}. Reply YES or tap your link to pick another time.',
    status: 'proposed',
  },
  {
    id: 'deposit',
    headline: 'Deposit unpaid for Tinashe Gumbo ($20). Send EcoCash prompt?',
    detail: 'Dental Checkup & Clean · Tomorrow 10:30',
    reason: 'Visits with a paid deposit have a 97% attendance rate.',
    actionLabel: 'Send deposit prompt',
    draft:
      'Hi Tinashe, your $20 deposit holds your 10:30 dental visit tomorrow. Pay via EcoCash, InnBucks, or ZimSwitch using your link.',
    status: 'proposed',
  },
  {
    id: 'backfill',
    headline: 'Thursday 14:00 cancelled — 3 waitlist matches. Fill with Mrs Ncube?',
    detail: 'Physiotherapy Session · Dr. Farai Mutasa',
    reason: 'Mrs Ncube has attended 6 prior visits with zero no-shows.',
    actionLabel: 'Offer to Mrs Ncube',
    draft:
      'Hi Mrs Ncube, a 14:00 physiotherapy slot opened this Thursday with Dr. Mutasa. Reply YES to claim it.',
    status: 'proposed',
  },
];

const WORKFLOW_TABS = [
  {
    step: '01',
    title: 'Your front desk sees tomorrow before it happens.',
    summary:
      'Every morning and afternoon, unconfirmed visits, unpaid deposits, and empty gaps surface in one calm timeline ready for one-tap approval.',
    metric: 'Replaces 45 minutes of manual WhatsApp chasing every afternoon.',
    rows: [
      { left: '08:30 · Nyasha Chikowore', right: 'Confirmed · GP Review', tone: 'mint' as const },
      { left: '10:30 · Tinashe Gumbo', right: 'Deposit $20 due · EcoCash', tone: 'amber' as const },
      { left: '14:00 · Open gap (Dr. Mutasa)', right: '3 waitlist matches ready', tone: 'mint' as const },
    ],
  },
  {
    step: '02',
    title: 'Patients confirm in one tap. No app, no password.',
    summary:
      'A short WhatsApp or SMS link opens directly to their visit card with two clear choices — confirm right away or claim one of three open alternatives.',
    metric: '93.4% of patients respond within 18 minutes on their existing phone.',
    rows: [
      { left: 'Avondale Medical · Thu 10:30', right: 'Dr. R. Chikwanda · Dental', tone: 'mint' as const },
      { left: 'Primary tap', right: 'Yes, I’m coming (saves instantly)', tone: 'mint' as const },
      { left: 'SMS fallback', right: 'Triggers automatically at +20m', tone: 'neutral' as const },
    ],
  },
  {
    step: '03',
    title: 'Cancelled slots fill themselves from your waitlist.',
    summary:
      'The moment someone cancels, Remindwell ranks reliable waitlist patients by attendance history and drafts the invite for reception to approve.',
    metric: 'Turns last-minute cancellations into attended billable hours.',
    rows: [
      { left: '14:00 slot released', right: 'Cancelled 18h ahead', tone: 'amber' as const },
      { left: 'Matched: Mrs Ncube', right: '6 prior visits · 0 no-shows', tone: 'mint' as const },
      { left: 'Chair status', right: 'Backfilled & confirmed in 4 min', tone: 'mint' as const },
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: 'Does it work for patients on basic phones as well as smartphones?',
    a: 'Yes. Patients with smartphones tap a short confirmation link inside WhatsApp. Patients without data or on basic handsets receive an SMS fallback and can reply YES or call the front desk directly.',
  },
  {
    q: 'What happens if a patient does not have WhatsApp or ignores the message?',
    a: 'If WhatsApp is undelivered after 20 minutes, Remindwell sends an SMS automatically, followed by email if you have one on file. Any patient still unconfirmed at 17:00 is grouped into one list for your receptionist.',
  },
  {
    q: 'Can we import our existing patient list?',
    a: 'Yes. Upload a CSV spreadsheet from your current reception desk or practice register. Names, phone numbers, and visit counts are ready in under ten minutes.',
  },
  {
    q: 'How do deposit refunds work when a patient cancels on time?',
    a: 'If a patient reschedules or cancels before your clinic’s cutoff window, you can refund the deposit back to their EcoCash, InnBucks, or card in one click, or carry it forward to the new slot automatically.',
  },
  {
    q: 'Who owns our patient records and appointment history?',
    a: 'Your clinic owns every record. You can export your full patient directory, appointment log, and payment ledger as CSV or PDF at any time with zero lock-in.',
  },
  {
    q: 'What happens during load shedding or a local internet drop?',
    a: 'Booking links and reminders continue sending from our servers even when your clinic Wi-Fi is down. The workspace loads cleanly on 3G mobile data and keeps unsaved forms safe until your signal returns.',
  },
  {
    q: 'How long does it take to train reception staff?',
    a: 'Most front-desk teams run their first live day after a 30-minute walkthrough. There are only five workspace screens, and every action can be undone in one tap.',
  },
  {
    q: 'Are we tied into an annual contract?',
    a: 'No. Monthly plans can be cancelled before your next billing date with zero penalty. Annual billing simply gives your clinic two months free.',
  },
];

const COMPARISON_ROWS = [
  { feature: 'Branches included', starter: '1 branch', growth: 'Up to 3 branches', enterprise: 'Unlimited' },
  { feature: 'Clinicians & rooms', starter: 'Up to 3', growth: 'Up to 12', enterprise: 'Unlimited' },
  { feature: 'WhatsApp + SMS fallback', starter: 'Included', growth: 'Included', enterprise: 'Dedicated sender ID' },
  { feature: 'Tomorrow assistant proposals', starter: 'Daily queue', growth: 'Queue + waitlist backfill', enterprise: 'Custom rules' },
  { feature: 'Local deposits (Dischub)', starter: 'EcoCash & InnBucks', growth: 'All 7 local & card rails', enterprise: 'Branch-level payouts' },
  { feature: 'Support response', starter: 'Next business day', growth: 'Same-day WhatsApp', enterprise: 'Named onboarding lead' },
];

const NAV_LINKS = [
  { label: 'Product', href: '#product' },
  { label: 'How it works', href: '#how-it-works' },
  { label: 'Payments', href: '#payments' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

function PortraitAvatar({
  src,
  alt,
  initials,
  sizeClass = 'w-12 h-12',
}: {
  src: string;
  alt: string;
  initials: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`${sizeClass} rounded-[10px] bg-[#0B1F1C] text-[#D1FAE5] font-mono text-[13px] font-semibold inline-flex items-center justify-center shrink-0`}
      >
        {initials}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-[10px] object-cover object-top border border-[#E4DDD0] shrink-0`}
    />
  );
}

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [walkthroughStep, setWalkthroughStep] = useState<0 | 1 | 2>(0);
  const [workflowTab, setWorkflowTab] = useState<0 | 1 | 2>(0);

  // Hero interactive proposal state
  const [heroProposalState, setHeroProposalState] = useState<
    'proposed' | 'editing' | 'approved' | 'dismissed'
  >('proposed');
  const [heroDraft, setHeroDraft] = useState(
    'Hi Rutendo & Tinashe, please confirm your visit at Avondale Medical tomorrow. Tap your link to confirm or move it.'
  );

  // Interactive assistant console state
  const [proposals, setProposals] = useState<DemoProposal[]>(INITIAL_ASSISTANT_PROPOSALS);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Pricing billing period
  const [annual, setAnnual] = useState(true);

  // FAQ open index
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  usePageMeta({
    title: 'Remindwell — Every clinic chair filled, confirmed, and paid before arrival',
    description:
      'WhatsApp confirmations, automatic backfill, and local deposits that cut clinic no-shows before the morning starts.',
    canonicalPath: '/',
    jsonLdId: 'rw-faq-jsonld',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const updateProposalStatus = (id: string, status: DemoProposal['status']) => {
    setProposals((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    if (editingId === id) setEditingId(null);
  };

  const updateProposalDraft = (id: string, draft: string) => {
    setProposals((prev) => prev.map((p) => (p.id === id ? { ...p, draft } : p)));
  };

  const WALKTHROUGH_SCENES = [
    {
      time: '0:00 — 0:30',
      title: '07:50 at the front desk',
      summary:
        'Reception opens Remindwell. Tomorrow’s unconfirmed patients are already grouped on the right rail with one-tap WhatsApp reminders ready for approval.',
      lines: [
        '08:30 · Nyasha Chikowore · GP Consultation · Confirmed',
        '09:15 · Rutendo Mashingaidze · Dental Clean · Deposit paid ($20 EcoCash)',
        '14:00 · Cancelled slot · 3 waitlist matches prepared',
      ],
    },
    {
      time: '0:30 — 1:00',
      title: '12:10 on the patient’s phone',
      summary:
        'The patient taps the link in WhatsApp — no download, no account, no password. One tap confirms; a second tap shows three open alternatives if they need to move.',
      lines: [
        'Avondale Medical & Dental · Thu 10:30 · Dr. R. Chikwanda',
        '[ Yes, I’m coming ]   [ I need to reschedule ]',
        '24-hour reminder scheduled automatically',
      ],
    },
    {
      time: '1:00 — 1:30',
      title: '16:40 cancellation recovered',
      summary:
        'When a patient cancels, Remindwell matches the gap to reliable waitlist patients and drafts the invite. Reception taps Approve, and the chair fills before closing.',
      lines: [
        'Slot opened: Thu 14:00 (Physiotherapy)',
        'Proposed match: Mrs Ncube (6 attended, 0 no-shows)',
        'Status: Backfilled & confirmed in 4 minutes',
      ],
    },
  ] as const;

  const activeWorkflow = WORKFLOW_TABS[workflowTab];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#0B1F1C]">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {/* 1. HEADER — Strict 3-zone top bar contract */}
      <header
        className={`sticky top-0 z-40 border-b transition-colors duration-150 ${
          scrolled
            ? 'rw-glass-light border-[#E4DDD0]'
            : 'rw-glass-dark border-[#18352F]'
        }`}
      >
        <div
          className={`max-w-[1200px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-8 transition-all duration-150 ${
            scrolled ? 'h-14' : 'h-[68px]'
          }`}
        >
          <Link to="/" aria-label="Remindwell home" className="shrink-0">
            <RemindwellWordmark tone={scrolled ? 'light' : 'dark'} compact={scrolled} />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-[14px] font-medium"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap transition-colors ${
                  scrolled
                    ? 'text-[#3D524D] hover:text-[#0B1F1C]'
                    : 'text-[#A6BEB8] hover:text-[#FAF8F5]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-5 shrink-0">
            <Link
              to="/app"
              className={`text-[13px] font-medium whitespace-nowrap transition-colors ${
                scrolled
                  ? 'text-[#0F766E] hover:text-[#0B1F1C]'
                  : 'text-[#A7F3D0] hover:text-[#FAF8F5]'
              }`}
            >
              Live workspace
            </Link>
            <Link
              to="/demo"
              className={buttonClasses({
                variant: scrolled ? 'primary' : 'mint',
                size: 'sm',
                tone: scrolled ? 'light' : 'dark',
              })}
            >
              Book a demo
            </Link>
          </div>

          <button
            type="button"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((o) => !o)}
            className={`lg:hidden min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-[8px] border cursor-pointer ${
              scrolled
                ? 'border-[#DFD7C8] text-[#0B1F1C] bg-[#FFFFFF]'
                : 'border-[#1A3933] text-[#FAF8F5] bg-[#0C1E1B]'
            }`}
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={RW_QUICK_TRANSITION}
              className="lg:hidden border-t border-[#1A3933] rw-glass-dark text-[#FAF8F5] px-4 py-4 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2 text-[14px]">
                {NAV_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                    className="py-2.5 px-3 rounded-[8px] bg-[#0C1E1B]/90 border border-[#1A3933] text-[#D9E7E4]"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
              <div className="pt-1 flex flex-col gap-2">
                <Link
                  to="/demo"
                  onClick={() => setMobileNavOpen(false)}
                  className={buttonClasses({
                    variant: 'mint',
                    size: 'md',
                    fullWidth: true,
                    tone: 'dark',
                  })}
                >
                  Book a clinic demo
                </Link>
                <Link
                  to="/app"
                  onClick={() => setMobileNavOpen(false)}
                  className={buttonClasses({
                    variant: 'secondary',
                    size: 'md',
                    fullWidth: true,
                    tone: 'dark',
                  })}
                >
                  Open the live workspace →
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="main-content">
        {/* 2. HERO — Magazine asymmetric split with photography + interactive live workspace console */}
        <section className="studio-dark-wash text-[#FAF8F5] border-b border-[#18352F]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-14 lg:pb-16">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Left editorial column */}
              <div className="lg:col-span-6 flex flex-col justify-between py-2 lg:py-4">
                <div>
                  <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#5EEAD4]">
                    Clinic Scheduling · Harare & Southern Africa
                  </p>
                  <h1 className="mt-4 font-display text-[38px] sm:text-[50px] lg:text-[60px] font-semibold leading-[1.03] tracking-[-0.03em] text-[#FAF8F5]">
                    Every clinic chair filled, confirmed, and paid before arrival.
                  </h1>
                  <p className="mt-5 text-[16px] sm:text-[18px] leading-[1.6] text-[#9DB5AF] max-w-[500px]">
                    WhatsApp confirmations, automatic waitlist backfill, and local EcoCash & InnBucks deposits that cut no-shows before the morning starts.
                  </p>

                  <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                    <Link
                      to="/demo"
                      className={buttonClasses({
                        variant: 'mint',
                        size: 'lg',
                        tone: 'dark',
                      })}
                    >
                      Book a clinic demo
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Button
                      variant="secondary"
                      size="lg"
                      tone="dark"
                      onClick={() => setWalkthroughOpen(true)}
                    >
                      <Play className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
                      90-sec walkthrough
                    </Button>
                  </div>
                </div>

                <div className="mt-10 pt-6 border-t border-[#18352F] flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#78938C]">
                  <span className="inline-flex items-center gap-2 text-[#C5DAD5]">
                    <FlatCheck size={14} className="text-[#5EEAD4]" />
                    Built for 3G networks & zero patient logins
                  </span>
                  <div className="flex items-center gap-4">
                    <Link
                      to="/app"
                      className="text-[#A7F3D0] hover:text-[#FAF8F5] transition-colors font-medium"
                    >
                      Workspace →
                    </Link>
                    <Link
                      to="/book/avondale-main"
                      className="text-[#A7F3D0] hover:text-[#FAF8F5] transition-colors font-medium"
                    >
                      Try patient booking →
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right visual column: Studio clinic photography + frosted interactive workspace overlay */}
              <div className="lg:col-span-6">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={RW_SPRING}
                  className="relative h-full min-h-[460px] rounded-[14px] border border-[#244E46] overflow-hidden bg-[#0C1E1B] flex flex-col justify-end rw-specular-rim"
                >
                  <img
                    src="/src/assets/images/hero_clinic_reception_1796357752324.jpg"
                    alt="Warm modern clinic reception with clinician welcoming a patient"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-center"
                  />
                  {/* Measured editorial scrim keeping top daylight readable and anchoring console below */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#071412] via-[#071412]/72 to-[#071412]/15"
                  />

                  {/* Interactive frosted clinic surface */}
                  <div
                    aria-label="Live clinic workspace preview"
                    className="relative z-10 m-3 sm:m-4 rounded-[12px] border border-[#2A584F] rw-glass-dark overflow-hidden"
                  >
                    <div className="px-4 py-2.5 border-b border-[#1A3933] flex items-center justify-between gap-2 text-[12px]">
                      <span className="font-mono text-[#A7F3D0] truncate">
                        Avondale Medical · Tomorrow
                      </span>
                      <span className="font-mono tabular-nums text-[#9DB5AF] shrink-0">
                        14 booked · 2 unconfirmed
                      </span>
                    </div>

                    <div className="divide-y divide-[#15302B] px-4">
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono tabular-nums text-[13px] font-semibold text-[#FAF8F5]">
                            09:15
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-[#FAF8F5] truncate">
                              Rutendo Mashingaidze
                            </div>
                            <div className="text-[12px] text-[#9DB5AF] truncate">
                              Dental Clean · EcoCash $20 paid
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#0D352D] border border-[#195346] text-[#A7F3D0] px-2 py-0.5 text-[11px] font-medium shrink-0">
                          <FlatCheck size={10} strokeWidth={3} />
                          Confirmed
                        </span>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono tabular-nums text-[13px] font-semibold text-[#FAF8F5]">
                            14:00
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-semibold text-[#FAF8F5] truncate">
                              Mrs Ncube
                            </div>
                            <div className="text-[12px] text-[#9DB5AF] truncate">
                              Physiotherapy · Backfilled from waitlist
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#0D352D] border border-[#195346] text-[#A7F3D0] px-2 py-0.5 text-[11px] font-medium shrink-0">
                          <FlatCheck size={10} strokeWidth={3} />
                          Filled
                        </span>
                      </div>
                    </div>

                    {/* Interactive assistant proposal inside hero surface */}
                    <div className="m-3 rounded-[10px] border border-[#244E46] bg-gradient-to-b from-[#102924] to-[#0A1C19] rw-gloss-card p-3">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                          Assistant proposal
                        </span>
                        {heroProposalState === 'approved' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A7F3D0]">
                            <FlatCheck size={11} strokeWidth={3} />
                            Sent
                          </span>
                        )}
                      </div>

                      <AnimatePresence mode="wait">
                        {heroProposalState === 'approved' ? (
                          <motion.div
                            key="hero-approved"
                            variants={RW_CONTENT_SWAP}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            className="space-y-1.5"
                          >
                            <p className="text-[13px] text-[#FAF8F5] leading-snug">
                              WhatsApp reminders sent to 2 unconfirmed patients. SMS fallback triggers at +20m.
                            </p>
                            <button
                              type="button"
                              onClick={() => setHeroProposalState('proposed')}
                              className="text-[12px] text-[#5EEAD4] hover:underline underline-offset-4 cursor-pointer"
                            >
                              Reset demo proposal
                            </button>
                          </motion.div>
                        ) : heroProposalState === 'dismissed' ? (
                          <motion.div
                            key="hero-dismissed"
                            variants={RW_CONTENT_SWAP}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            className="space-y-1.5"
                          >
                            <p className="text-[13px] text-[#9DB5AF]">
                              Proposal dismissed. No messages sent.
                            </p>
                            <button
                              type="button"
                              onClick={() => setHeroProposalState('proposed')}
                              className="text-[12px] text-[#5EEAD4] hover:underline underline-offset-4 cursor-pointer"
                            >
                              Restore proposal
                            </button>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="hero-active"
                            variants={RW_CONTENT_SWAP}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                          >
                            <p className="text-[13px] font-semibold text-[#FAF8F5] leading-snug">
                              2 patients unconfirmed for tomorrow — send reminders?
                            </p>
                            <p className="text-[12px] text-[#9DB5AF] mt-0.5">
                              Unconfirmed visits cancel late 4x more often.
                            </p>
                            <AnimatePresence>
                              {heroProposalState === 'editing' && (
                                <motion.div
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={RW_QUICK_TRANSITION}
                                  className="mt-2.5"
                                >
                                  <label htmlFor="hero-draft-input" className="sr-only">
                                    Reminder message draft
                                  </label>
                                  <textarea
                                    id="hero-draft-input"
                                    rows={2}
                                    value={heroDraft}
                                    onChange={(e) => setHeroDraft(e.target.value)}
                                    className="w-full rounded-[8px] border border-[#244E46] bg-[#071412] text-[#FAF8F5] text-[12px] p-2.5 focus:outline-none focus:border-[#5EEAD4]"
                                  />
                                </motion.div>
                              )}
                            </AnimatePresence>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                tone="dark"
                                variant="mint"
                                onClick={() => setHeroProposalState('approved')}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                tone="dark"
                                variant="secondary"
                                onClick={() =>
                                  setHeroProposalState(
                                    heroProposalState === 'editing' ? 'proposed' : 'editing'
                                  )
                                }
                              >
                                {heroProposalState === 'editing' ? 'Done editing' : 'Edit'}
                              </Button>
                              <Button
                                size="sm"
                                tone="dark"
                                variant="ghost"
                                onClick={() => setHeroProposalState('dismissed')}
                              >
                                Dismiss
                              </Button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>

          {/* Hairline stat strip anchored on warm paper */}
          <div className="paper-grain bg-[#FAF7F2] text-[#0B1F1C] border-t border-[#E4DDD0]">
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4DDD0]">
                {[
                  { num: '-64%', label: 'No-show reduction' },
                  { num: '93.4%', label: 'Advance confirmation rate' },
                  { num: '$18,400', label: 'Annual revenue recovered / branch' },
                  { num: '25 sec', label: 'Median patient booking time' },
                ].map((stat, idx) => (
                  <div
                    key={stat.label}
                    className={`py-4 sm:py-1 ${
                      idx === 0 ? 'sm:pr-6' : 'sm:px-6'
                    }`}
                  >
                    <div className="font-mono tabular-nums text-[30px] sm:text-[36px] font-semibold tracking-tight text-[#0B1F1C] leading-none">
                      {stat.num}
                    </div>
                    <div className="text-[13px] text-[#465B56] mt-2">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 pt-4 border-t border-[#E4DDD0] text-[12px] text-[#647772] font-mono">
                Measured averages across 4 Harare & Bulawayo clinics over 60 days vs prior baseline.
              </p>
            </div>
          </div>
        </section>

        {/* 3. HOW IT WORKS — Asymmetric Bento with Interactive Stage + Real Photography */}
        <section id="how-it-works" className="py-14 lg:py-20 border-b border-[#E4DDD0]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 max-w-[1160px]">
              <div className="max-w-[600px]">
                <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
                  How it works
                </p>
                <h2 className="mt-2 font-display text-[32px] sm:text-[42px] font-semibold leading-[1.08] tracking-[-0.025em]">
                  Three quiet steps from empty chair to attended visit.
                </h2>
              </div>
              <p className="text-[14px] text-[#465B56] max-w-[340px]">
                Designed around receptionists at 07:50 and patients tapping links on mobile data.
              </p>
            </div>

            <div className="mt-8 grid lg:grid-cols-12 gap-6 items-stretch">
              {/* Left bento: interactive 3-stage clinic flow */}
              <div className="lg:col-span-7 rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] rw-gloss-card rw-gloss-card-light rw-specular-rim-light flex flex-col justify-between overflow-hidden">
                <div className="grid grid-cols-3 border-b border-[#E4DDD0] bg-[#FAF7F2]">
                  {WORKFLOW_TABS.map((tab, idx) => {
                    const active = workflowTab === idx;
                    return (
                      <button
                        key={tab.step}
                        type="button"
                        onClick={() => setWorkflowTab(idx as 0 | 1 | 2)}
                        className={`relative px-3 sm:px-5 py-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FFFFFF] text-[#0B1F1C]'
                            : 'text-[#5A6C68] hover:text-[#0B1F1C]'
                        }`}
                      >
                        <div className="font-mono tabular-nums text-[11px] text-[#0F766E] font-semibold">
                          Step {tab.step}
                        </div>
                        <div className="text-[13px] font-semibold mt-0.5 truncate">
                          {idx === 0 ? 'Morning triage' : idx === 1 ? 'One-tap confirm' : 'Auto backfill'}
                        </div>
                        {active && (
                          <motion.span
                            layoutId="landing-workflow-tab"
                            transition={RW_SPRING_SNAPPY}
                            aria-hidden="true"
                            className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0F766E]"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={workflowTab}
                    variants={RW_CONTENT_SWAP}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6"
                  >
                    <div>
                      <h3 className="font-display text-[24px] sm:text-[28px] font-semibold leading-snug text-[#0B1F1C]">
                        {activeWorkflow.title}
                      </h3>
                      <p className="mt-2.5 text-[15px] text-[#465B56] leading-relaxed">
                        {activeWorkflow.summary}
                      </p>
                    </div>

                    {/* Live structured state preview */}
                    <div className="rounded-[10px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#071412] text-[#FAF8F5] divide-y divide-[#15302B] rw-specular-rim">
                      {activeWorkflow.rows.map((r) => (
                        <div
                          key={r.left}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[12px]"
                        >
                          <span className="text-[#E2ECE9]">{r.left}</span>
                          <span
                            className={
                              r.tone === 'amber'
                                ? 'text-[#FCD34D]'
                                : r.tone === 'neutral'
                                ? 'text-[#9DB5AF]'
                                : 'text-[#5EEAD4]'
                            }
                          >
                            {r.right}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-[#E4DDD0] flex items-center gap-2 text-[13px] font-medium text-[#0B1F1C]">
                      <FlatCheck size={14} className="text-[#0F766E]" />
                      <span>{activeWorkflow.metric}</span>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Right bento: Patient mobile photography showcase */}
              <div className="lg:col-span-5 relative min-h-[380px] rounded-[14px] border border-[#244E46] overflow-hidden bg-[#0B1F1C] flex flex-col justify-end rw-gloss-card rw-specular-rim">
                <img
                  src="/src/assets/images/patient_mobile_booking_1796357753094.jpg"
                  alt="Patient confirming a clinic appointment on her smartphone"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#071412] via-[#071412]/55 to-transparent"
                />
                <div className="relative z-10 p-6 text-[#FAF8F5] space-y-2">
                  <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#5EEAD4]">
                    Patient experience
                  </div>
                  <p className="font-display text-[22px] font-semibold leading-snug">
                    25 seconds on 3G mobile data. Zero accounts or passwords.
                  </p>
                  <Link
                    to="/book/avondale-main"
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#A7F3D0] hover:text-[#FAF8F5] pt-1"
                  >
                    Open live patient booking
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. THE ASSISTANT — Dark editorial studio band */}
        <section id="product" className="studio-dark-wash text-[#FAF8F5] py-14 lg:py-20 border-b border-[#18352F]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-[620px]">
                <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#5EEAD4]">
                  The assistant
                </p>
                <h2 className="mt-2 font-display text-[32px] sm:text-[42px] font-semibold leading-[1.08] tracking-[-0.025em]">
                  It prepares the morning before your desk opens.
                </h2>
              </div>
              <p className="text-[15px] text-[#9DB5AF] max-w-[400px] leading-relaxed">
                Instead of clicking through five calendars, reception reviews pre-built actions and approves with one tap. Try these live below.
              </p>
            </div>

            <div className="mt-8 grid lg:grid-cols-3 gap-5">
              {proposals.map((p) => {
                const isEditing = editingId === p.id;
                return (
                  <motion.div
                    key={p.id}
                    layout
                    transition={RW_SPRING}
                    className="rounded-[12px] border border-[#244E46] bg-gradient-to-b from-[#0E2420] to-[#091916] p-6 flex flex-col justify-between gap-5 rw-gloss-card rw-specular-rim"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[#78938C]">
                          {p.id === 'unconfirmed'
                            ? 'Tomorrow queue'
                            : p.id === 'deposit'
                            ? 'Deposit follow-up'
                            : 'Waitlist backfill'}
                        </span>
                        {p.status === 'approved' && (
                          <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#0D352D] border border-[#195346] px-2 py-0.5 text-[11px] font-medium text-[#A7F3D0]">
                            <FlatCheck size={10} strokeWidth={3} />
                            Approved
                          </span>
                        )}
                        {p.status === 'dismissed' && (
                          <span className="rounded-[6px] bg-[#122B27] border border-[#1A3933] px-2 py-0.5 text-[11px] text-[#78938C]">
                            Dismissed
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-[16px] font-semibold text-[#FAF8F5] leading-snug">
                        {p.headline}
                      </h3>
                      <p className="mt-1.5 text-[13px] text-[#9DB5AF]">{p.detail}</p>
                      <p className="mt-4 pt-3 border-t border-[#15302B] text-[12px] text-[#78938C] leading-relaxed">
                        {p.reason}
                      </p>

                      <AnimatePresence>
                        {isEditing && (
                          <motion.div
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={RW_QUICK_TRANSITION}
                            className="mt-3"
                          >
                            <label htmlFor={`draft-${p.id}`} className="sr-only">
                              Edit message for {p.id}
                            </label>
                            <textarea
                              id={`draft-${p.id}`}
                              rows={3}
                              value={p.draft}
                              onChange={(e) => updateProposalDraft(p.id, e.target.value)}
                              className="w-full rounded-[8px] border border-[#244E46] bg-[#071412] text-[#FAF8F5] text-[12px] p-2.5 focus:outline-none focus:border-[#5EEAD4]"
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {p.status === 'proposed' ? (
                      <div className="flex flex-wrap gap-2 pt-3 border-t border-[#15302B]">
                        <Button
                          size="sm"
                          tone="dark"
                          variant="mint"
                          onClick={() => updateProposalStatus(p.id, 'approved')}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          tone="dark"
                          variant="secondary"
                          onClick={() => setEditingId(isEditing ? null : p.id)}
                        >
                          {isEditing ? 'Close edit' : 'Edit'}
                        </Button>
                        <Button
                          size="sm"
                          tone="dark"
                          variant="ghost"
                          onClick={() => updateProposalStatus(p.id, 'dismissed')}
                        >
                          Dismiss
                        </Button>
                      </div>
                    ) : (
                      <div className="pt-3 border-t border-[#15302B] flex items-center justify-between text-[12px]">
                        <span className="text-[#9DB5AF]">
                          {p.status === 'approved'
                            ? 'Action queued for delivery.'
                            : 'Skipped without sending.'}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateProposalStatus(p.id, 'proposed')}
                          className="text-[#5EEAD4] hover:underline underline-offset-4 cursor-pointer"
                        >
                          Undo
                        </button>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>

            <p className="mt-8 text-[14px] font-medium text-[#A7F3D0] flex items-center gap-2">
              <FlatCheck size={15} strokeWidth={2.8} />
              Remindwell never sends a message, moves a booking, or charges a deposit without your approval.
            </p>
          </div>
        </section>

        {/* 5. CAPABILITIES — Architectural 2x2 hairline grid */}
        <section className="paper-grain py-14 lg:py-20 border-b border-[#E4DDD0]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-[620px]">
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
                What changes on day one
              </p>
              <h2 className="mt-2 font-display text-[32px] sm:text-[42px] font-semibold leading-[1.08] tracking-[-0.025em]">
                Built for busy reception desks, not software demos.
              </h2>
            </div>

            <div className="mt-10 rounded-[14px] border border-[#E4DDD0] bg-[#E4DDD0] grid md:grid-cols-2 gap-px overflow-hidden rw-elev">
              {[
                {
                  num: '01',
                  title: 'The front desk sees the whole day at a glance.',
                  body: 'Every room, clinician, confirmation status, and paid deposit sits on one vertical timeline. Swipe or tap to mark attended without digging through menus.',
                },
                {
                  num: '02',
                  title: 'Patients confirm with one tap — no app, no password.',
                  body: 'No downloads, no forgotten logins, no clinic portal sign-ups. Patients receive a clean link on WhatsApp or SMS and settle their slot in seconds.',
                },
                {
                  num: '03',
                  title: 'Every branch keeps its own schedule and its own payouts.',
                  body: 'Run one clinic or five branches across Harare and Bulawayo. Each branch has its own booking link, clinician roster, reminder wording, and settlement account.',
                },
                {
                  num: '04',
                  title: 'Booking works on the phone your patients actually have.',
                  body: 'Patient booking pages stay lightweight for 3G networks and older Android screens, with large 48px time buttons and automatic draft recovery if signal drops.',
                },
              ].map((cap) => (
                <div key={cap.num} className="bg-[#FFFFFF] p-7 sm:p-9">
                  <span className="font-mono tabular-nums text-[12px] font-semibold text-[#0F766E]">
                    {cap.num}
                  </span>
                  <h3 className="mt-3 font-display text-[22px] sm:text-[24px] font-semibold leading-snug text-[#0B1F1C]">
                    {cap.title}
                  </h3>
                  <p className="mt-3 text-[15px] text-[#465B56] leading-relaxed">
                    {cap.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. PAYMENTS (Dischub + 7 real payment logos) */}
        <section id="payments" className="py-14 lg:py-20 border-b border-[#E4DDD0]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5">
                <DischubLogo compact />
                <h2 className="mt-4 font-display text-[32px] sm:text-[40px] font-semibold leading-[1.08] tracking-[-0.025em]">
                  Deposits that use the rails your patients already trust.
                </h2>
                <p className="mt-3 text-[15px] text-[#465B56] leading-relaxed">
                  Collect optional booking deposits through Dischub using Zimbabwe’s everyday mobile wallets and bank cards, settled directly to your branch account.
                </p>
              </div>

              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 rw-gloss-card rw-gloss-card-light rw-specular-rim-light">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#647772] mb-4">
                    Supported local & card settlement rails
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {ALL_DISCHUB_METHOD_IDS.map((method) => (
                      <PaymentMethodLogo key={method} method={method} size="lg" />
                    ))}
                  </div>
                </div>

                <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] divide-y sm:divide-y-0 sm:divide-x divide-[#E4DDD0] grid sm:grid-cols-3 rw-specular-rim-light">
                  {[
                    {
                      title: 'Isolated branch settlement',
                      body: 'Each clinic branch settles into its own USD or ZiG account.',
                    },
                    {
                      title: 'One-click refunds',
                      body: 'Return deposits to EcoCash, InnBucks, or card when cancelled on time.',
                    },
                    {
                      title: 'Clean cash-up ties',
                      body: 'Every payment maps to the booking reference automatically.',
                    },
                  ].map((pt) => (
                    <div key={pt.title} className="p-5">
                      <div className="flex items-center gap-2 text-[14px] font-semibold text-[#0B1F1C]">
                        <FlatCheck size={14} className="text-[#0F766E]" />
                        {pt.title}
                      </div>
                      <p className="mt-1.5 text-[13px] text-[#465B56] leading-relaxed">
                        {pt.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. SECURITY & DATA */}
        <section id="security" className="py-16 lg:py-20 border-b border-[#E4DDD0] bg-[#F2EDE3]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5">
                <div className="inline-flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
                  <Shield className="w-4 h-4" aria-hidden="true" />
                  Security & privacy
                </div>
                <h2 className="mt-2 font-display text-[30px] sm:text-[38px] font-semibold leading-[1.1] tracking-[-0.02em]">
                  Patient data stays with your clinic.
                </h2>
                <p className="mt-3 text-[15px] text-[#465B56] leading-relaxed">
                  Medical schedules deserve strict clinic isolation and plain, verifiable technical controls.
                </p>
                <div className="mt-5">
                  <Link
                    to="/security"
                    className="text-[14px] font-medium text-[#0F766E] hover:text-[#0B1F1C] underline underline-offset-4"
                  >
                    Read our security notes →
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-[14px] border border-[#DFD7C8] bg-[#DFD7C8] grid sm:grid-cols-2 gap-px overflow-hidden">
                {[
                  {
                    title: 'Separate clinic records',
                    body: 'Each clinic’s patient directory and booking links are strictly isolated. Unknown links return 404.',
                  },
                  {
                    title: 'Role-based staff access',
                    body: 'Receptionists, clinicians, and clinic owners only see the actions their role requires.',
                  },
                  {
                    title: 'Encrypted in transit and at rest',
                    body: 'All patient details and confirmation links travel over TLS and are stored encrypted.',
                  },
                  {
                    title: 'Regional data stewardship',
                    body: 'Patient lists are never sold, shared across clinics, or used to train external models.',
                  },
                ].map((item) => (
                  <div key={item.title} className="bg-[#FAF7F2] p-6">
                    <h3 className="text-[15px] font-semibold text-[#0B1F1C]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-[14px] text-[#465B56] leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 8. TESTIMONIALS — Asymmetric editorial grid using real studio portraits */}
        <section className="py-14 lg:py-20 border-b border-[#E4DDD0]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
              From clinic desks
            </p>
            <h2 className="mt-2 font-display text-[32px] sm:text-[42px] font-semibold leading-[1.08] tracking-[-0.025em]">
              Operational numbers from real practice schedules.
            </h2>

            <div className="mt-8 grid lg:grid-cols-12 gap-5 items-stretch">
              {/* Featured pull quote */}
              <figure className="lg:col-span-6 rounded-[14px] border border-[#244E46] bg-gradient-to-b from-[#0E2420] to-[#071412] text-[#FAF8F5] p-7 sm:p-9 flex flex-col justify-between gap-8 rw-gloss-card rw-specular-rim">
                <div>
                  <span className="font-mono tabular-nums text-[12px] uppercase tracking-wider text-[#5EEAD4]">
                    -72% weekly no-shows
                  </span>
                  <blockquote className="mt-4 font-display text-[22px] sm:text-[26px] leading-[1.35] text-[#FAF8F5]">
                    “We dropped from 11 dental no-shows a week to 3 in our first month. Taking a $20 EcoCash deposit on 45-minute cleanings paid for the year in week two.”
                  </blockquote>
                </div>
                <figcaption className="flex items-center gap-3.5 pt-5 border-t border-[#18352F]">
                  <PortraitAvatar
                    src="/src/assets/images/portrait_dr_tendai_1796357753146.jpg"
                    alt="Dr. Tendai Moyo"
                    initials="TM"
                    sizeClass="w-12 h-12"
                  />
                  <div className="min-w-0">
                    <div className="text-[15px] font-semibold text-[#FAF8F5] truncate">
                      Dr. Tendai Moyo
                    </div>
                    <div className="text-[13px] text-[#9DB5AF] truncate">
                      Avondale Medical & Dental · 4 clinicians, Harare
                    </div>
                  </div>
                </figcaption>
              </figure>

              {/* Stacked editorial quotes */}
              <div className="lg:col-span-6 flex flex-col gap-5">
                <figure className="flex-1 rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 sm:p-7 flex flex-col justify-between gap-5 rw-gloss-card rw-gloss-card-light rw-specular-rim-light">
                  <blockquote className="text-[15px] leading-relaxed text-[#0B1F1C]">
                    “I used to spend 15:00 to 16:30 calling tomorrow’s list on my desk phone. Now I approve the unconfirmed batch in thirty seconds and only call the two people who didn’t reply.”
                  </blockquote>
                  <figcaption className="flex items-center gap-3.5 pt-4 border-t border-[#E4DDD0]">
                    <PortraitAvatar
                      src="/src/assets/images/portrait_dr_rumbidzai_1796357755004.jpg"
                      alt="Dr. Rumbidzai Chikwanda"
                      initials="RC"
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[#0B1F1C] truncate">
                        Dr. Rumbidzai Chikwanda
                      </div>
                      <div className="text-[12px] text-[#5A6C68] truncate">
                        Clinical Lead · Borrowdale Physio & Dental Studio
                      </div>
                    </div>
                  </figcaption>
                </figure>

                <figure className="flex-1 rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 sm:p-7 flex flex-col justify-between gap-5 rw-gloss-card rw-gloss-card-light rw-specular-rim-light">
                  <blockquote className="text-[15px] leading-relaxed text-[#0B1F1C]">
                    “Two Thursday cancellations used to mean $140 gone. Last week both slots filled from our waitlist before lunch without me picking up the phone once.”
                  </blockquote>
                  <figcaption className="flex items-center gap-3.5 pt-4 border-t border-[#E4DDD0]">
                    <PortraitAvatar
                      src="/src/assets/images/portrait_director_nyasha_1796357754691.jpg"
                      alt="Nyasha Mutasa"
                      initials="NM"
                      sizeClass="w-11 h-11"
                    />
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[#0B1F1C] truncate">
                        Nyasha Mutasa
                      </div>
                      <div className="text-[12px] text-[#5A6C68] truncate">
                        Practice Director · Hillside Eye & Specialist Centre, Bulawayo
                      </div>
                    </div>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        {/* 9. PRICING */}
        <section id="pricing" className="paper-grain py-14 lg:py-20 border-b border-[#E4DDD0]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
                  Pricing
                </p>
                <h2 className="mt-2 font-display text-[32px] sm:text-[42px] font-semibold leading-[1.08] tracking-[-0.025em]">
                  Simple pricing per clinic.
                </h2>
              </div>

              <div
                role="group"
                aria-label="Billing interval"
                className="inline-flex rounded-[8px] border border-[#DFD7C8] bg-[#FFFFFF] p-1 self-start rw-specular-rim-light"
              >
                <button
                  type="button"
                  onClick={() => setAnnual(false)}
                  className={`relative px-3.5 py-2 text-[13px] font-medium rounded-[6px] cursor-pointer transition-colors ${
                    !annual ? 'text-[#FAF8F5]' : 'text-[#465B56] hover:text-[#0B1F1C]'
                  }`}
                >
                  {!annual && (
                    <motion.span
                      layoutId="landing-billing-pill"
                      transition={RW_SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-[6px] bg-gradient-to-b from-[#13322D] to-[#0B1F1C] rw-gloss-btn"
                    />
                  )}
                  <span className="relative z-10">Monthly</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnnual(true)}
                  className={`relative px-3.5 py-2 text-[13px] font-medium rounded-[6px] cursor-pointer transition-colors ${
                    annual ? 'text-[#FAF8F5]' : 'text-[#465B56] hover:text-[#0B1F1C]'
                  }`}
                >
                  {annual && (
                    <motion.span
                      layoutId="landing-billing-pill"
                      transition={RW_SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-[6px] bg-gradient-to-b from-[#13322D] to-[#0B1F1C] rw-gloss-btn"
                    />
                  )}
                  <span className="relative z-10">Annual (2 months free)</span>
                </button>
              </div>
            </div>

            <div className="mt-8 grid lg:grid-cols-3 gap-5">
              {[
                {
                  name: 'Starter',
                  price: annual ? '$49' : '$59',
                  cadence: '/month',
                  desc: 'For solo practices and single-room clinics cutting no-shows.',
                  cta: 'Start with Starter',
                  highlight: false,
                },
                {
                  name: 'Growth',
                  price: annual ? '$119' : '$145',
                  cadence: '/month',
                  desc: 'For busy multi-clinician practices using deposits and waitlist backfill.',
                  cta: 'Book a clinic demo',
                  highlight: true,
                },
                {
                  name: 'Enterprise',
                  price: 'Custom',
                  cadence: '',
                  desc: 'For hospital groups and clinic networks across four or more branches.',
                  cta: 'Talk to us',
                  highlight: false,
                },
              ].map((tier) => (
                <div
                  key={tier.name}
                  className={`rounded-[14px] border p-6 sm:p-7 flex flex-col justify-between gap-6 rw-gloss-card ${
                    tier.highlight
                      ? 'rw-glass-dark text-[#FAF8F5] border-[#244E46] rw-specular-rim'
                      : 'bg-[#FFFFFF] text-[#0B1F1C] border-[#E4DDD0] rw-gloss-card-light rw-specular-rim-light'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-[24px] font-semibold">
                        {tier.name}
                      </h3>
                      {tier.highlight && (
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                          Most clinics
                        </span>
                      )}
                    </div>
                    <div className="mt-5 flex items-baseline gap-1">
                      <span className="font-mono tabular-nums text-[40px] font-semibold tracking-tight leading-none">
                        {tier.price}
                      </span>
                      {tier.cadence && (
                        <span
                          className={`text-[14px] ${
                            tier.highlight ? 'text-[#9DB5AF]' : 'text-[#5A6C68]'
                          }`}
                        >
                          {tier.cadence}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-3 text-[14px] leading-relaxed ${
                        tier.highlight ? 'text-[#9DB5AF]' : 'text-[#465B56]'
                      }`}
                    >
                      {tier.desc}
                    </p>
                  </div>

                  <Link
                    to={`/demo?plan=${tier.name.toLowerCase()}`}
                    className={buttonClasses({
                      variant: tier.highlight ? 'mint' : 'secondary',
                      size: 'md',
                      fullWidth: true,
                      tone: tier.highlight ? 'dark' : 'light',
                    })}
                  >
                    {tier.cta}
                  </Link>
                </div>
              ))}
            </div>

            {/* Comparison matrix */}
            <div className="mt-8 rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] overflow-x-auto rw-elev">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#E4DDD0] text-[11px] font-mono uppercase tracking-wider text-[#5A6C68]">
                    <th className="py-3.5 px-5 font-medium">Included</th>
                    <th className="py-3.5 px-5 font-medium">Starter</th>
                    <th className="py-3.5 px-5 font-medium text-[#0F766E]">Growth</th>
                    <th className="py-3.5 px-5 font-medium">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DDD0] text-[14px]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#FAF7F2]/60 transition-colors">
                      <td className="py-3.5 px-5 font-medium text-[#0B1F1C]">
                        {row.feature}
                      </td>
                      <td className="py-3.5 px-5 text-[#465B56]">{row.starter}</td>
                      <td className="py-3.5 px-5 font-medium text-[#0F766E]">
                        {row.growth}
                      </td>
                      <td className="py-3.5 px-5 text-[#465B56]">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13px] text-[#5A6C68]">
                No setup fee. Cancel anytime. Full CSV & PDF data export on exit.
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                tone="light"
                onClick={() => downloadMarketingBrochurePdf()}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Download Marketing Brochure & ROI Matrix (PDF)
              </Button>
            </div>
          </div>
        </section>

        {/* 10. FAQ */}
        <section id="faq" className="py-14 lg:py-20 border-b border-[#E4DDD0]">
          <div className="max-w-[840px] mx-auto px-4 sm:px-6">
            <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
              Questions
            </p>
            <h2 className="mt-2 font-display text-[32px] sm:text-[40px] font-semibold leading-[1.1] tracking-[-0.02em]">
              Straight answers before you switch.
            </h2>

            <div className="mt-8 divide-y divide-[#E4DDD0] border-y border-[#E4DDD0]">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                    >
                      <span className="text-[16px] font-semibold text-[#0B1F1C]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#5A6C68] shrink-0 transition-transform duration-150 ${
                          open ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={RW_QUICK_TRANSITION}
                          className="pb-5 pr-8 text-[15px] text-[#465B56] leading-relaxed"
                        >
                          {item.a}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 11. BOOK A LIVE DEMO — Interactive Scheduler + Marketing Brochure Pack */}
        <section id="book-demo" className="studio-dark-wash text-[#FAF8F5] py-14 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="grid lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#5EEAD4]">
                    Book your clinic walkthrough
                  </p>
                  <h2 className="mt-2 font-display text-[32px] sm:text-[44px] font-semibold leading-[1.08] tracking-[-0.025em]">
                    See tomorrow’s clinic list filled before your doors open.
                  </h2>
                  <p className="mt-4 text-[16px] text-[#9DB5AF] leading-relaxed">
                    Pick a 15-minute slot in Harare time. We import your clinician hours live, send a test confirmation to your phone, and configure Dischub deposit options.
                  </p>
                </div>

                <ul className="space-y-2.5 pt-4 border-t border-[#18352F] text-[14px] text-[#E2ECE9]">
                  {[
                    'Live test of WhatsApp confirmation + SMS fallback on your handset',
                    'Worked ROI estimate for your clinic’s weekly patient volume',
                    'Full Marketing & Clinic ROI Brochure (PDF) ready to share with partners',
                  ].map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5">
                      <FlatCheck size={14} className="text-[#5EEAD4] mt-0.5 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Button
                    type="button"
                    size="md"
                    variant="mint"
                    tone="dark"
                    onClick={() => downloadMarketingBrochurePdf()}
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Download Marketing PDF
                  </Button>
                  <Link
                    to="/app"
                    className={buttonClasses({
                      variant: 'secondary',
                      size: 'md',
                      tone: 'dark',
                    })}
                  >
                    Open live workspace
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] text-[#0B1F1C] p-6 sm:p-8 rw-gloss-card rw-gloss-card-light rw-specular-rim-light">
                  <DemoBookingScheduler />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 12. FOOTER */}
      <footer className="bg-[#FAF7F2] border-t border-[#E4DDD0] py-10">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <RemindwellWordmark tone="light" compact />
            <p className="text-[13px] text-[#465B56]">
              42 King George Road, Avondale, Harare ·{' '}
              <a
                href="mailto:hello@remindwell.co.zw"
                className="text-[#0B1F1C] hover:underline underline-offset-4"
              >
                hello@remindwell.co.zw
              </a>
            </p>
          </div>

          <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] text-[#465B56]">
            <Link to="/privacy" className="hover:text-[#0B1F1C]">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[#0B1F1C]">
              Terms
            </Link>
            <Link to="/security" className="hover:text-[#0B1F1C]">
              Security
            </Link>
            <Link to="/status" className="hover:text-[#0B1F1C]">
              Status
            </Link>
          </nav>
        </div>
      </footer>

      {/* 90-second interactive walkthrough drawer */}
      <Drawer
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        title="90-second clinic walkthrough"
        subtitle="How a day runs from 07:50 to 16:40"
        footer={
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/app"
              className="text-[13px] font-medium text-[#0F766E] hover:underline underline-offset-4"
            >
              Open live workspace →
            </Link>
            <Link
              to="/demo"
              className={buttonClasses({ variant: 'primary', size: 'sm', tone: 'light' })}
            >
              Book a clinic demo
            </Link>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {WALKTHROUGH_SCENES.map((scene, idx) => {
              const active = walkthroughStep === idx;
              return (
                <button
                  key={scene.time}
                  type="button"
                  onClick={() => setWalkthroughStep(idx as 0 | 1 | 2)}
                  className={`relative rounded-[8px] border px-2.5 py-2 text-left cursor-pointer transition-colors ${
                    active
                      ? 'border-[#0B1F1C] text-[#FAF8F5]'
                      : 'bg-[#FFFFFF] text-[#0B1F1C] border-[#E4DDD0] hover:bg-[#F2EDE3]/60'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="walkthrough-scene-pill"
                      transition={RW_SPRING_SNAPPY}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-[7px] bg-gradient-to-b from-[#13322D] to-[#0B1F1C] rw-gloss-btn"
                    />
                  )}
                  <div className="relative z-10 font-mono tabular-nums text-[11px] opacity-80">
                    {scene.time}
                  </div>
                  <div className="relative z-10 text-[12px] font-semibold mt-0.5 truncate">
                    Scene {idx + 1}
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={walkthroughStep}
              variants={RW_CONTENT_SWAP}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="rounded-[12px] border border-[#E4DDD0] bg-[#FFFFFF] p-5 space-y-3 rw-gloss-card rw-gloss-card-light rw-specular-rim-light"
            >
              <div className="font-mono tabular-nums text-[12px] text-[#0F766E]">
                {WALKTHROUGH_SCENES[walkthroughStep].time}
              </div>
              <h3 className="font-display text-[22px] font-semibold text-[#0B1F1C]">
                {WALKTHROUGH_SCENES[walkthroughStep].title}
              </h3>
              <p className="text-[14px] text-[#465B56] leading-relaxed">
                {WALKTHROUGH_SCENES[walkthroughStep].summary}
              </p>
              <div className="rounded-[10px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#071412] text-[#FAF8F5] p-3.5 font-mono text-[12px] space-y-2 rw-specular-rim">
                {WALKTHROUGH_SCENES[walkthroughStep].lines.map((line) => (
                  <div key={line} className="flex items-start gap-2">
                    <FlatCheck size={12} className="text-[#5EEAD4] mt-0.5" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </Drawer>
    </div>
  );
}
