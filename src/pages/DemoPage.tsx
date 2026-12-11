import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, FileText } from 'lucide-react';
import { motion } from 'motion/react';
import {
  Button,
  FlatCheck,
  RemindwellWordmark,
} from '../packages/ui';
import { RW_QUICK_TRANSITION } from '../packages/ui/motion';
import { usePageMeta } from '../packages/core/utils/seo';
import { downloadMarketingBrochurePdf } from '../packages/core/utils/pdfDocs';
import { DemoBookingScheduler } from '../components/marketing/DemoBookingScheduler';

export default function DemoPage() {
  const [searchParams] = useSearchParams();
  const initialPlan = searchParams.get('plan') ?? 'growth';
  const [selectedPlan, setSelectedPlan] = useState(
    ['starter', 'growth', 'enterprise'].includes(initialPlan) ? initialPlan : 'growth'
  );
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([
    'Cut no-shows with WhatsApp reminders',
    'Collect EcoCash & InnBucks deposits',
  ]);

  usePageMeta({
    title: 'Book a 15-minute clinic demo — Remindwell',
    description:
      'Pick a live 15-minute walkthrough slot for your clinic desk, WhatsApp confirmations, and Dischub local deposits.',
    canonicalPath: '/demo',
  });

  return (
    <div className="min-h-screen paper-grain bg-[#FAF7F2] text-[#0B1F1C]">
      <header className="sticky top-0 z-30 border-b border-[#E4DDD0] rw-glass-light">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <Link to="/" aria-label="Remindwell home" className="shrink-0">
            <RemindwellWordmark tone="light" compact />
          </Link>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => downloadMarketingBrochurePdf()}
              className="hidden sm:inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0F766E] hover:text-[#0B1F1C] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Marketing Brochure PDF
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-[14px] text-[#465B56] hover:text-[#0B1F1C] whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Back to overview
            </Link>
          </div>
        </div>
      </header>

      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={RW_QUICK_TRANSITION}
        className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 lg:py-12"
      >
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left editorial rail: Personalized Agenda + Marketing Brochure Download */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
            <div>
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#0F766E]">
                15-minute live clinic walkthrough
              </p>
              <h1 className="mt-2 font-display text-[34px] sm:text-[42px] font-semibold leading-[1.06] tracking-[-0.025em]">
                See your own schedule running on Remindwell.
              </h1>
              <p className="mt-4 text-[15px] text-[#465B56] leading-relaxed">
                No slide deck. Pick an open time slot and we will configure your real clinic hours, test a live WhatsApp link on your phone, and review Dischub settlement.
              </p>
            </div>

            <div className="rounded-[12px] border border-[#E4DDD0] bg-[#FFFFFF] p-5 space-y-3 rw-gloss-card rw-gloss-card-light rw-specular-rim-light">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#0F766E]">
                  Your 15-minute agenda
                </span>
                <span className="font-mono text-[11px] uppercase text-[#5A6C68]">
                  Plan: {selectedPlan}
                </span>
              </div>
              <ul className="space-y-2.5 text-[13px] text-[#0B1F1C]">
                {[
                  '00–04 min · Import your clinicians & opening hours in natural language',
                  '04–09 min · Send a live WhatsApp confirmation link straight to your handset',
                  '09–12 min · Walkthrough waitlist backfill & EcoCash / InnBucks deposits',
                  '12–15 min · Rollout plan & reception desk training schedule',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <FlatCheck size={14} className="text-[#0F766E] mt-0.5 shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              {selectedPriorities.length > 0 && (
                <div className="pt-3 border-t border-[#E4DDD0] text-[12px] text-[#465B56]">
                  Tailored focus: <span className="text-[#0B1F1C] font-medium">{selectedPriorities.join(' · ')}</span>
                </div>
              )}
            </div>

            {/* Marketing PDF Kit Card */}
            <div className="rounded-[12px] border border-[#244E46] rw-glass-dark text-[#FAF8F5] p-5 space-y-3 rw-gloss-card rw-specular-rim">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                  Share with clinic partners
                </span>
                <FileText className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
              </div>
              <h2 className="font-display text-[19px] font-semibold">
                Remindwell Marketing & Clinic ROI Brochure (PDF)
              </h2>
              <p className="text-[13px] text-[#9DB5AF] leading-relaxed">
                Includes Harare & Bulawayo clinic benchmarks (-64% no-shows), 4-chair ROI breakdown, Dischub payment rails, and plan comparison matrix.
              </p>
              <Button
                type="button"
                size="sm"
                tone="dark"
                variant="mint"
                onClick={() => downloadMarketingBrochurePdf()}
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                Download Marketing Brochure PDF
              </Button>
            </div>
          </div>

          {/* Right: Proper Multi-Section Demo Booking Scheduler */}
          <div className="lg:col-span-7">
            <div className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 sm:p-8 rw-gloss-card rw-gloss-card-light rw-specular-rim-light">
              <DemoBookingScheduler
                initialPlan={initialPlan}
                onPlanChange={setSelectedPlan}
                onPrioritiesChange={setSelectedPriorities}
              />
            </div>
          </div>
        </div>
      </motion.main>
    </div>
  );
}
