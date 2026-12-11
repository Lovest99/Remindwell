import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { RW_OVERLAY_VARIANTS, RW_SPRING } from './motion';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClass?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  widthClass = 'md:w-[460px]',
}: DrawerProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => panelRef.current?.focus(), 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="drawer-backdrop"
          variants={RW_OVERLAY_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-[55] flex items-end md:items-stretch md:justify-end bg-[#040D0B]/70 backdrop-blur-[8px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ opacity: 0.7, x: 36, y: 12 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 32, y: 10 }}
            transition={RW_SPRING}
            className={`flex flex-col w-full ${widthClass} max-h-[90vh] md:max-h-none md:h-full rounded-t-[14px] md:rounded-none border-t md:border-t-0 md:border-l border-[#E4DDD0] rw-glass-light text-[#0B1F1C] dark:border-[#244E46] dark:rw-glass-dark dark:text-[#FAF8F5] focus:outline-none`}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#E4DDD0]/80 dark:border-[#1E4039] shrink-0">
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="font-serif text-[20px] font-semibold leading-snug truncate"
                >
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-[13px] font-mono text-[#5A6C68] dark:text-[#84A39D] mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="rw-press min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-[8px] text-[#5A6C68] hover:bg-[#EFEAE0]/90 dark:text-[#9DB5AF] dark:hover:bg-[#163630] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

            {footer && (
              <div className="px-5 py-3.5 border-t border-[#E4DDD0]/80 dark:border-[#1E4039] shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
