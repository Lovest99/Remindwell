import React from 'react';
import { MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import type { Branch } from '../packages/core/schemas/remindwell';
import { FlatCheck } from '../packages/ui';
import { RW_QUICK_TRANSITION } from '../packages/ui/motion';

export interface PublicLinkShellProps {
  branch: Branch | null;
  children: React.ReactNode;
}

export function PublicLinkShell({ branch, children }: PublicLinkShellProps) {
  return (
    <div className="min-h-screen paper-grain bg-[#FAF7F2] text-[#0B1F1C] flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to appointment confirmation
      </a>

      <header className="sticky top-0 z-30 border-b border-[#E4DDD0] rw-glass-light">
        <div className="max-w-[540px] mx-auto px-4 py-3.5 flex items-center gap-3">
          <span
            className="w-9 h-9 rounded-[8px] bg-gradient-to-b from-[#13322D] to-[#0B1F1C] text-[#A7F3D0] inline-flex items-center justify-center shrink-0 rw-gloss-btn"
            aria-hidden="true"
          >
            <FlatCheck size={17} strokeWidth={2.8} />
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-[15px] leading-tight text-[#0B1F1C] truncate">
              {branch ? branch.name : 'Appointment Confirmation'}
            </div>
            {branch && (
              <div className="text-[12px] text-[#5A6C68] flex items-center gap-1 mt-0.5 truncate">
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{branch.address}</span>
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1 max-w-[540px] w-full mx-auto px-4 py-7">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={RW_QUICK_TRANSITION}
        >
          {children}
        </motion.div>
      </main>

      <footer className="border-t border-[#E4DDD0] py-4 text-center text-[12px] text-[#5A6C68]">
        Direct clinic confirmation link · No login required
      </footer>
    </div>
  );
}
