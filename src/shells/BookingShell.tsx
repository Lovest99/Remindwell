import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import type { Branch } from '../packages/core/schemas/remindwell';
import { buttonClasses, FlatCheck } from '../packages/ui';
import { RW_QUICK_TRANSITION } from '../packages/ui/motion';

export interface BookingShellProps {
  branch: Branch | null;
  backTo?: string;
  backLabel?: string;
  notFound?: boolean;
  children: React.ReactNode;
}

export function BookingShell({
  branch,
  backTo,
  backLabel = 'Back',
  notFound = false,
  children,
}: BookingShellProps) {
  return (
    <div className="min-h-screen paper-grain bg-[#FAF7F2] text-[#0B1F1C] flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to booking
      </a>

      <header className="sticky top-0 z-30 border-b border-[#E4DDD0] rw-glass-light">
        <div className="max-w-[600px] mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-[8px] bg-gradient-to-b from-[#13322D] to-[#0B1F1C] text-[#A7F3D0] inline-flex items-center justify-center shrink-0 rw-gloss-btn"
              aria-hidden="true"
            >
              <FlatCheck size={17} strokeWidth={2.8} />
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-[15px] leading-tight text-[#0B1F1C] truncate">
                {branch ? branch.name : 'Remindwell Booking'}
              </div>
              {branch && (
                <div className="text-[12px] text-[#5A6C68] flex items-center gap-1 mt-0.5 truncate">
                  <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{branch.address}</span>
                </div>
              )}
            </div>
          </div>

          {backTo && (
            <Link
              to={backTo}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#465B56] hover:text-[#0B1F1C] shrink-0 py-1.5 px-2.5 rounded-[8px] hover:bg-[#F2EDE3] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              {backLabel}
            </Link>
          )}
        </div>
      </header>

      <main id="main-content" className="flex-1 max-w-[600px] w-full mx-auto px-4 py-6 pb-28">
        {notFound ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={RW_QUICK_TRANSITION}
            className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] p-7 text-center space-y-4 mt-6 rw-gloss-card rw-gloss-card-light rw-specular-rim-light"
          >
            <p className="font-mono text-[12px] uppercase tracking-wider text-[#5A6C68]">
              404 · Clinic not found
            </p>
            <h1 className="font-display text-[26px] font-semibold text-[#0B1F1C]">
              We could not find this clinic booking page.
            </h1>
            <p className="text-[15px] text-[#465B56] leading-relaxed">
              The link may be mistyped or the clinic may have updated its address. Check your message or contact your clinic desk.
            </p>
            <div className="pt-2">
              <Link
                to="/"
                className={buttonClasses({ variant: 'secondary', size: 'md', tone: 'light' })}
              >
                Return to Remindwell
              </Link>
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={RW_QUICK_TRANSITION}
          >
            {children}
          </motion.div>
        )}
      </main>

      <footer className="border-t border-[#E4DDD0] py-4 text-center text-[12px] text-[#5A6C68]">
        No account or password needed · Powered by Remindwell
      </footer>
    </div>
  );
}
