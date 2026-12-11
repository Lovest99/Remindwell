import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from './Button';
import { RW_MODAL_VARIANTS, RW_OVERLAY_VARIANTS } from './motion';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  onConfirm?: () => void;
  loading?: boolean;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  onConfirm,
  loading = false,
}: DialogProps) {
  const titleId = useId();
  const descId = useId();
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
          key="dialog-backdrop"
          variants={RW_OVERLAY_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#040D0B]/70 backdrop-blur-[8px]"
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
            aria-describedby={description ? descId : undefined}
            variants={RW_MODAL_VARIANTS}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-[440px] rounded-[14px] border border-[#E4DDD0] rw-glass-light text-[#0B1F1C] dark:border-[#244E46] dark:rw-glass-dark dark:text-[#FAF8F5] p-6 focus:outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id={titleId} className="font-serif text-[20px] font-semibold leading-snug">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="rw-press min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[8px] text-[#5A6C68] hover:bg-[#EFEAE0]/90 dark:text-[#9DB5AF] dark:hover:bg-[#163630] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {description && (
              <p
                id={descId}
                className="mt-2 text-[14px] text-[#465B56] dark:text-[#9DB5AF] leading-relaxed"
              >
                {description}
              </p>
            )}

            {children && <div className="mt-4">{children}</div>}

            {onConfirm && (
              <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button variant="secondary" onClick={onClose} disabled={loading}>
                  {cancelLabel}
                </Button>
                <Button
                  variant={confirmVariant}
                  onClick={onConfirm}
                  loading={loading}
                >
                  {confirmLabel ?? 'Confirm'}
                </Button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
