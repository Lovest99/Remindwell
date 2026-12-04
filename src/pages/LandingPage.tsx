import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  CalendarCheck2,
  ShieldCheck,
  Building2,
  Clock,
  Smartphone,
  Menu,
  X,
} from 'lucide-react';
import { remindwellApi } from '../packages/core/api-client/remindwell';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  DISCHUB_METHODS,
  DischubLogo,
  PaymentMethodLogo,
  SelectInput,
  TextInput,
  useToast,
} from '../packages/ui';
import type { TenantPlan } from '../packages/core/schemas/remindwell';

const HERO_IMG = '/src/assets/images/hero_clinic_reception_1796357752324.jpg';
const MOBILE_IMG = '/src/assets/images/patient_mobile_booking_1796357753094.jpg';
const PORTRAIT_NYASHA = '/src/assets/images/portrait_director_nyasha_1796357754691.jpg';
const PORTRAIT_RUMBIDZAI = '/src/assets/images/portrait_dr_rumbidzai_1796357755004.jpg';
const PORTRAIT_TENDAI = '/src/assets/images/portrait_dr_tendai_1796357753146.jpg';

const REVEAL_TRANSITION = { duration: 0.36, ease: [0.16, 1, 0.3, 1] as const };

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  priority?: boolean;
}

function SafeImage({ src, alt, className = '', fallbackLabel, priority = false }: SafeImageProps) {
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-gradient-to-br from-slate-800 via-teal-950 to-slate-900 text-teal-200 font-semibold text-xs tracking-wide ${className}`}
      >
        {fallbackLabel ?? 'Remindwell'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setErrored(true)}
      className={className}
    />
  );
}

export function LandingPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroVignetteTab, setHeroVignetteTab] = useState<'confirmed' | 'backfilled'>('confirmed');

  // Interactive instant tenant provisioning form
  const [clinicName, setClinicName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [city, setCity] = useState('Harare');
  const [plan, setPlan] = useState<TenantPlan>('growth');
  const [formError, setFormError] = useState('');
  const [provisioning, setProvisioning] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleCreateSandboxClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clinicName.trim().length < 2) {
      setFormError('Enter your clinic or practice name.');
      return;
    }
    if (ownerName.trim().length < 2) {
      setFormError('Enter the practice manager or lead clinician name.');
      return;
    }
    if (!ownerEmail.includes('@')) {
      setFormError('Enter a valid work email address.');
      return;
    }
    setFormError('');
    setProvisioning(true);
    try {
      const created = await remindwellApi.createTenant({
        orgName: clinicName.trim(),
        city: city.trim() || 'Harare',
        address: `12 Main Avenue, ${city.trim() || 'Harare'}`,
        phone: '+263 24 233 0100',
        ownerName: ownerName.trim(),
        ownerEmail: ownerEmail.trim(),
        plan,
        brandColor: '#0f766e',
        dischubEnabled: true,
      });
      await remindwellApi.setActiveTenant(created.id);
      showToast(`${created.orgName} workspace provisioned`, 'success');
      navigate('/app');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create workspace.');
    } finally {
      setProvisioning(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/92 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            Remindwell
          </Link>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
            aria-label="Primary"
          >
            <a
              href="#capabilities"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Capabilities
            </a>
            <a
              href="#payments"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Dischub Pay
            </a>
            <a
              href="#clinics"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Clinics
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link to="/app" className="hidden sm:inline-flex">
              <Button variant="primary" size="sm">
                Open Workspace
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-controls="landing-mobile-nav"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile slide-down nav */}
        {mobileMenuOpen && (
          <nav
            id="landing-mobile-nav"
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1.5 animate-fade-in shadow-lg"
          >
            <a
              href="#capabilities"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Capabilities
            </a>
            <a
              href="#payments"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Dischub Pay
            </a>
            <a
              href="#clinics"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Clinics
            </a>
            <a
              href="#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Pricing
            </a>
            <div className="pt-2 grid grid-cols-2 gap-2">
              <Link to="/app" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="primary" size="md" fullWidth>
                  Clinic Desk
                </Button>
              </Link>
              <Link to="/superadmin" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="secondary" size="md" fullWidth>
                  Super Admin
                </Button>
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content">
        {/* MAGNIFICENT EDITORIAL HERO */}
        <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-teal-950 text-white">
          {/* Subtle atmospheric radial gradient glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(20,184,166,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(14,165,233,0.14),transparent_55%)]"
          />

          <div className="relative max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12 sm:pb-16">
            {/* Editorial Hero Split — items-stretch for balanced 1440px composition */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2">
                <p className="text-xs font-medium tracking-wide text-teal-300">
                  Multi-tenant scheduling · Automated WhatsApp reminders · Dischub local deposits
                </p>

                <h1
                  className="font-bold tracking-tight text-white leading-[1.06]"
                  style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.85rem)' }}
                >
                  Every clinic chair filled, confirmed, and paid before arrival.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Remindwell gives medical, dental, and physiotherapy practices automated 24-hour
                  WhatsApp confirmations, instant cancellation backfill, and local EcoCash, InnBucks,
                  and ZimSwitch deposits through Dischub.
                </p>

                {/* Primary CTA + Secondary Role Workspaces */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                  <Link to="/app" className="w-full sm:w-auto">
                    <button
                      type="button"
                      className="w-full sm:w-auto min-h-[50px] px-6 rounded-xl font-semibold text-sm text-slate-950 bg-gradient-to-r from-teal-300 via-emerald-300 to-teal-200 hover:brightness-105 active:scale-[0.985] transition-all inline-flex items-center justify-center gap-2 shadow-lg shadow-teal-950/40 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                    >
                      <span>Launch Clinic Workspace</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </Link>

                  <Link to="/superadmin" className="w-full sm:w-auto">
                    <button
                      type="button"
                      className="w-full sm:w-auto min-h-[50px] px-5 rounded-xl font-medium text-sm text-white bg-white/10 hover:bg-white/15 border border-white/15 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                    >
                      <Building2 className="h-4 w-4 text-teal-300" aria-hidden="true" />
                      <span>Super Admin Console</span>
                    </button>
                  </Link>
                </div>

                {/* Direct interactive public previews */}
                <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                  <Link
                    to="/book/avondale-main"
                    className="py-1 hover:text-teal-300 underline underline-offset-4 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
                  >
                    Try Patient Booking (/book/avondale-main) →
                  </Link>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <Link
                    to="/c/tok_demo_booked"
                    className="py-1 hover:text-teal-300 underline underline-offset-4 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
                  >
                    Try One-Tap Confirm Link (/c/token) →
                  </Link>
                </div>
              </div>

              {/* Right Architectural Hero Visual Frame */}
              <div className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-white/15 bg-slate-800 min-h-[300px] sm:min-h-[380px] lg:min-h-[460px] shadow-2xl shadow-black/40">
                <SafeImage
                  src={HERO_IMG}
                  alt="Sunlit modern medical and dental clinic reception lounge"
                  fallbackLabel="Avondale Medical & Dental Reception"
                  priority
                  className="w-full h-full object-cover lg:absolute lg:inset-0"
                />
                {/* Measured scrim for crisp foreground legibility */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent"
                />

                {/* Interactive anchored real-schedule vignette inside bottom of hero frame */}
                <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-5 sm:right-5 rounded-2xl bg-slate-950/82 backdrop-blur-md border border-white/15 p-4 text-white">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-300 pb-2.5 border-b border-white/10">
                    <span className="font-medium text-white truncate">
                      Avondale Medical &amp; Dental
                    </span>
                    <div
                      className="inline-flex items-center rounded-lg bg-white/10 p-0.5 shrink-0"
                      role="tablist"
                      aria-label="Preview schedule status"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={heroVignetteTab === 'confirmed'}
                        onClick={() => setHeroVignetteTab('confirmed')}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                          heroVignetteTab === 'confirmed'
                            ? 'bg-teal-400/20 text-teal-200'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        94% confirmed
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={heroVignetteTab === 'backfilled'}
                        onClick={() => setHeroVignetteTab('backfilled')}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                          heroVignetteTab === 'backfilled'
                            ? 'bg-teal-400/20 text-teal-200'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Backfilled
                      </button>
                    </div>
                  </div>
                  {heroVignetteTab === 'confirmed' ? (
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-300 tabular-nums">09:30</span>
                        <span className="flex-1 truncate text-white font-medium">
                          Dental Checkup · Rutendo M.
                        </span>
                        <span className="text-emerald-300 font-medium shrink-0">EcoCash $20</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-300 tabular-nums">10:30</span>
                        <span className="flex-1 truncate text-white font-medium">
                          Physiotherapy · Simbarashe N.
                        </span>
                        <span className="text-teal-300 font-medium shrink-0">InnBucks $15</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-300 tabular-nums">14:15</span>
                        <span className="flex-1 truncate text-white font-medium">
                          GP Consult · Tatenda K.
                        </span>
                        <span className="text-teal-300 font-medium shrink-0">Filled in 11m</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-300 tabular-nums">15:30</span>
                        <span className="flex-1 truncate text-white font-medium">
                          Crown Prep · Chipo M.
                        </span>
                        <span className="text-emerald-300 font-medium shrink-0">ZimSwitch $30</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 4-Column Full-Width Quantified Proof Strip below Hero */}
            <div className="mt-10 sm:mt-12 rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xs grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-white/10">
              <div className="px-5 py-4 sm:py-5">
                <p className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  -64%
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  Missed appointments in first 60 days
                </p>
              </div>
              <div className="px-5 py-4 sm:py-5 border-l border-white/10 lg:border-l-0">
                <p className="font-mono text-2xl sm:text-3xl font-bold text-teal-300 tabular-nums">
                  93.4%
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  Average 24h patient confirmation rate
                </p>
              </div>
              <div className="px-5 py-4 sm:py-5">
                <p className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  $18,400
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  Annual revenue recovered per 4-chair clinic
                </p>
              </div>
              <div className="px-5 py-4 sm:py-5 border-l border-white/10 lg:border-l-0">
                <p className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  25 sec
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  Median time from link tap to confirmed slot
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CAPABILITIES — Asymmetric Editorial Bento (01 to 04) */}
        <section id="capabilities" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-2xl space-y-3 mb-10 sm:mb-14">
            <p className="text-xs font-semibold text-teal-700">Built for front-desk speed</p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Four workflows that stop empty consultation rooms.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Every clinic tenant gets an isolated schedule, branded booking wizard, automated
              WhatsApp/SMS/Email sequence, and instant backfill queue.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* 01. Marquee Bento (7 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={REVEAL_TRANSITION}
              className="lg:col-span-7 rounded-3xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 flex flex-col justify-between gap-6 transition-shadow hover:shadow-md"
            >
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-slate-900">
                  01. Daily reception timeline &amp; instant backfill
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                  View every clinician&apos;s day on one monospace timeline. Confirm, mark attended,
                  reschedule, or swipe on mobile in a single motion. When someone cancels, the open
                  slot routes straight to your Unscheduled queue for one-click backfill.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100 shadow-xs">
                <div className="flex items-center gap-3.5 px-4 py-3">
                  <span className="w-1 h-8 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    09:30
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      Rutendo Mashingaidze
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Dental Checkup · Dr. Rumbidzai Chikwanda
                    </p>
                  </div>
                  <span className="text-xs font-medium text-emerald-700 shrink-0">Confirmed</span>
                </div>
                <div className="flex items-center gap-3.5 px-4 py-3">
                  <span className="w-1 h-8 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    14:00
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">Vimbai Chigumba</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Paediatric Wellness · Dr. Claire Sibanda
                    </p>
                  </div>
                  <span className="text-xs font-medium text-amber-700 shrink-0">Rescheduled</span>
                </div>
                <div className="flex items-center gap-3.5 px-4 py-3 bg-slate-50/70">
                  <span className="w-1 h-8 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    15:00
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      Open slot ready for backfill
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      45 min · Dr. Rumbidzai Chikwanda
                    </p>
                  </div>
                  <Link
                    to="/app"
                    className="text-xs font-semibold text-teal-800 hover:underline shrink-0"
                  >
                    Open Desk →
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* 02. Patient Mobile Confirmation Photo Card (5 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ ...REVEAL_TRANSITION, delay: 0.05 }}
              className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white overflow-hidden flex flex-col transition-shadow hover:shadow-md"
            >
              <div className="relative h-56 sm:h-64 bg-slate-100 overflow-hidden">
                <SafeImage
                  src={MOBILE_IMG}
                  alt="Patient confirming clinic appointment from a smartphone"
                  fallbackLabel="Mobile Confirmation Flow"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-slate-900">
                    02. Zero-login patient confirmation links
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Patients tap a single WhatsApp or SMS link to confirm, pick one of three
                    alternative times, or cancel cleanly—no passwords or app downloads.
                  </p>
                </div>
                <Link
                  to="/c/tok_demo_booked"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-teal-950 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 w-fit"
                >
                  Preview live patient link
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>

            {/* 03. Multi-tenant Architecture (5 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={REVEAL_TRANSITION}
              className="lg:col-span-5 rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 text-white p-6 sm:p-8 flex flex-col justify-between gap-6 transition-shadow hover:shadow-lg"
            >
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-white">
                  03. True multi-tenant clinic SaaS
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Provision unlimited clinic organizations from the Super Admin console. Each tenant
                  gets custom brand colors, dedicated booking slugs, isolated patient records, and
                  per-branch Dischub settlement routing.
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
                <div className="text-xs text-slate-300 space-y-0.5">
                  <p className="font-semibold text-white">4 live demo clinics ready</p>
                  <p>Harare · Bulawayo · Victoria Falls</p>
                </div>
                <Link to="/superadmin">
                  <button
                    type="button"
                    className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
                  >
                    Open Super Admin
                  </button>
                </Link>
              </div>
            </motion.div>

            {/* 04. Online Booking Wizard (7 cols) */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ ...REVEAL_TRANSITION, delay: 0.05 }}
              className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col justify-between gap-6 transition-shadow hover:shadow-md"
            >
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-slate-900">
                  04. 15-minute slot booking built for Slow-3G mobile
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Patients pick a service, select any or a specific clinician, scan Morning/Afternoon
                  slots across the next 14 days, and download an instant calendar invite. Form inputs
                  persist across spotty mobile connections.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600">
                <div className="flex items-start gap-2.5">
                  <Clock className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-slate-900">Live conflict checks</p>
                    <p className="mt-0.5">Respects weekly hours and provider time off</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Smartphone className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-slate-900">44px thumb targets</p>
                    <p className="mt-0.5">Designed for 375px screens with zero clutter</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <CalendarCheck2 className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-slate-900">Instant .ICS &amp; Google Sync</p>
                    <p className="mt-0.5">Two-way calendar updates for clinic rooms</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* DISCHUB LOCAL PAYMENT GATEWAY SHOWCASE */}
        <section
          id="payments"
          className="border-y border-slate-200 bg-gradient-to-b from-slate-50 via-teal-50/30 to-white py-16 sm:py-24"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <DischubLogo className="h-7" />
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                  Collect appointment deposits with every local payment method via Dischub.
                </h2>
                <p className="text-base text-slate-600 leading-relaxed">
                  Patients secure high-demand dental, physio, and specialist slots in seconds using
                  their everyday mobile wallet or ZimSwitch card—settled directly to each clinic
                  tenant&apos;s account.
                </p>
              </div>
              <Link to="/book/avondale-main/dental-checkup-clean" className="shrink-0">
                <Button variant="primary" size="md">
                  Try live Dischub checkout
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
            </div>

            {/* Real Payment Method Logo Grid */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={REVEAL_TRANSITION}
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3"
            >
              {ALL_DISCHUB_METHOD_IDS.map((methodId) => {
                const meta = DISCHUB_METHODS[methodId];
                return (
                  <div
                    key={methodId}
                    className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col items-center text-center gap-3 hover:border-teal-300 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200"
                  >
                    <PaymentMethodLogo method={methodId} size="lg" />
                    <div>
                      <p className="text-xs font-bold text-slate-900">{meta.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{meta.shortDesc}</p>
                    </div>
                  </div>
                );
              })}
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Instant USSD &amp; Wallet Push</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    EcoCash, OneMoney, InnBucks, and O&apos;mari trigger direct mobile approval so
                    patients finish booking without leaving the page.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Building2 className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Tenant-Isolated Settlements</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Every clinic configures its own Dischub Merchant ID, preferred local rails, and
                    USD or ZiG settlement ledger.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarCheck2 className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Automatic Refund &amp; Ledger Sync</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Deposits appear beside the patient&apos;s timeline visit and reconcile in one click
                    inside the Payments tab.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ATTRIBUTABLE CLINIC TESTIMONIALS */}
        <section id="clinics" className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="max-w-2xl space-y-2 mb-10">
            <p className="text-xs font-semibold text-teal-700">Measured clinical outcomes</p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Trusted by busy clinics across Zimbabwe.
            </h2>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={REVEAL_TRANSITION}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {[
              {
                img: PORTRAIT_NYASHA,
                initials: 'NG',
                name: 'Nyasha Gondo',
                role: 'Operations Director · Avondale Medical & Dental',
                metric: 'No-shows fell from 15.2% to 4.1% in 8 weeks',
                quote:
                  'Reception used to spend two hours every afternoon phoning patients. Now 93% confirm over WhatsApp automatically and cancelled dental chairs backfill before noon.',
              },
              {
                img: PORTRAIT_RUMBIDZAI,
                initials: 'RC',
                name: 'Dr. Rumbidzai Chikwanda',
                role: 'Lead Dental Surgeon · Avondale Clinic Group',
                metric: '$3,100 monthly recovered via EcoCash deposits',
                quote:
                  'Adding a $20 Dischub deposit on hygiene and crown appointments virtually ended last-minute disappearances. Patients appreciate paying with EcoCash or InnBucks right at checkout.',
              },
              {
                img: PORTRAIT_TENDAI,
                initials: 'TM',
                name: 'Dr. Tendai Moyo',
                role: 'General Practitioner · Harare',
                metric: '100% schedule clarity across 4 clinicians',
                quote:
                  'My phone timeline shows who confirmed, who rescheduled, and who checked in at reception without interrupting consultations.',
              },
            ].map((item) => (
              <article
                key={item.name}
                className="rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-6 transition-all duration-200 hover:shadow-md hover:border-slate-300"
              >
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-teal-800">{item.metric}</p>
                  <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
                </div>
                <div className="flex items-center gap-3.5 pt-4 border-t border-slate-100">
                  <SafeImage
                    src={item.img}
                    alt={item.name}
                    fallbackLabel={item.initials}
                    className="h-11 w-11 rounded-full object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 truncate">{item.role}</p>
                  </div>
                </div>
              </article>
            ))}
          </motion.div>
        </section>

        {/* PRICING + LIVE MULTI-TENANT PROVISIONING */}
        <section
          id="pricing"
          className="border-t border-slate-200 bg-slate-50 py-16 sm:py-24"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-teal-700">Transparent SaaS plans</p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
                Start a single branch or run a national clinic network.
              </h2>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={REVEAL_TRANSITION}
              className="grid grid-cols-1 lg:grid-cols-3 gap-5"
            >
              {[
                {
                  key: 'starter' as TenantPlan,
                  audience: 'For solo practices',
                  name: 'Starter',
                  price: '$49',
                  cadence: '/month per branch',
                  features: [
                    'Up to 3 providers · 1 branch',
                    'Branded online booking page',
                    'WhatsApp, SMS & Email sequences',
                    'Dischub local payment deposits',
                  ],
                  featured: false,
                },
                {
                  key: 'growth' as TenantPlan,
                  audience: 'For growing multi-clinician clinics',
                  name: 'Growth',
                  price: '$129',
                  cadence: '/month up to 3 branches',
                  features: [
                    'Up to 15 providers · 3 branches',
                    'Cancellation backfill queue & reports',
                    'Custom reminder templates & Google Sync',
                    'Full Dischub ledger, refunds & links',
                  ],
                  featured: true,
                },
                {
                  key: 'enterprise' as TenantPlan,
                  audience: 'For clinic groups & healthcare networks',
                  name: 'Enterprise',
                  price: '$299',
                  cadence: '/month unlimited branches',
                  features: [
                    'Unlimited providers & branches',
                    'Multi-tenant Super Admin console',
                    'Custom Dischub settlement routing',
                    'Dedicated onboarding & SLA support',
                  ],
                  featured: false,
                },
              ].map((tier) => (
                <div
                  key={tier.name}
                  className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-200 ${
                    tier.featured
                      ? 'bg-gradient-to-b from-slate-900 to-teal-950 text-white border border-slate-800 shadow-xl shadow-slate-900/15'
                      : 'bg-white text-slate-900 border border-slate-200 hover:border-slate-300 hover:shadow-md'
                  }`}
                >
                  <div className="space-y-4">
                    <div>
                      <p
                        className={`text-xs font-medium ${
                          tier.featured ? 'text-teal-300' : 'text-slate-500'
                        }`}
                      >
                        {tier.audience}
                      </p>
                      <h3 className="text-xl font-bold mt-1">{tier.name}</h3>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-bold tabular-nums">{tier.price}</span>
                      <span
                        className={`text-xs ${tier.featured ? 'text-slate-300' : 'text-slate-500'}`}
                      >
                        {tier.cadence}
                      </span>
                    </div>
                    <ul className="space-y-2.5 pt-2 border-t border-current/10 text-sm">
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            aria-hidden="true"
                            className={`h-4 w-4 shrink-0 mt-0.5 ${
                              tier.featured ? 'text-teal-300' : 'text-teal-700'
                            }`}
                          />
                          <span className={tier.featured ? 'text-slate-200' : 'text-slate-600'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPlan(tier.key);
                      document.getElementById('provision-form')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className={`w-full min-h-[46px] rounded-xl text-sm font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                      tier.featured
                        ? 'bg-gradient-to-r from-teal-300 to-emerald-300 text-slate-950 hover:brightness-105'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    Start with {tier.name}
                  </button>
                </div>
              ))}
            </motion.div>

            {/* Live Tenant Provisioning Card */}
            <div
              id="provision-form"
              className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-xs"
            >
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs font-semibold text-teal-700">Instant clinic sandbox</p>
                <h3 className="text-2xl font-bold tracking-tight text-slate-900">
                  Provision a live clinic tenant right now.
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Enter your practice details to spin up an isolated tenant workspace with its own
                  public booking URL, Dischub payment checkout, and automated reminders.
                </p>
              </div>

              <form
                onSubmit={handleCreateSandboxClinic}
                noValidate
                className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5"
              >
                <TextInput
                  label="Clinic / Practice Name"
                  required
                  placeholder="e.g. Highlands Dental Suite"
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                />
                <TextInput
                  label="Lead Clinician / Manager"
                  required
                  placeholder="e.g. Dr. Kudzai Moyo"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                />
                <TextInput
                  label="Work Email"
                  type="email"
                  required
                  placeholder="desk@highlandsdental.co.zw"
                  value={ownerEmail}
                  onChange={(e) => setOwnerEmail(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <TextInput
                    label="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                  <SelectInput
                    label="Plan"
                    value={plan}
                    onChange={(e) => setPlan(e.target.value as TenantPlan)}
                  >
                    <option value="starter">Starter</option>
                    <option value="growth">Growth</option>
                    <option value="enterprise">Enterprise</option>
                  </SelectInput>
                </div>
                {formError && (
                  <p role="alert" className="sm:col-span-2 text-xs font-medium text-red-600">
                    {formError}
                  </p>
                )}
                <div className="sm:col-span-2 pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Includes Dischub EcoCash, InnBucks, OneMoney &amp; ZimSwitch checkout.
                  </p>
                  <Button type="submit" variant="brand" size="md" loading={provisioning}>
                    Provision &amp; Open Clinic
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row md:items-center justify-between gap-6 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-900">Remindwell</p>
            <p>© {new Date().getFullYear()} Remindwell Health Scheduling · Harare, Zimbabwe</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-medium text-slate-600">
            <Link to="/app" className="py-1.5 hover:text-slate-900 transition-colors">
              Clinic Dashboard
            </Link>
            <Link to="/superadmin" className="py-1.5 hover:text-slate-900 transition-colors">
              Super Admin Console
            </Link>
            <Link to="/book/avondale-main" className="py-1.5 hover:text-slate-900 transition-colors">
              Public Booking
            </Link>
            <Link to="/c/tok_demo_booked" className="py-1.5 hover:text-slate-900 transition-colors">
              Patient Confirm
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
