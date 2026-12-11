import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FlatCheck } from './Brand';
import { RW_SPRING } from './motion';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastOptions {
  onUndo?: () => void | Promise<void>;
  undoLabel?: string;
  durationMs?: number;
}

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  onUndo?: () => void | Promise<void>;
  undoLabel?: string;
}

interface ToastContextValue {
  showToast: (
    message: string,
    variant?: ToastVariant,
    options?: ToastOptions
  ) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      variant: ToastVariant = 'success',
      options?: ToastOptions
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          variant,
          onUndo: options?.onUndo,
          undoLabel: options?.undoLabel ?? 'Undo',
        },
      ]);
      const duration = options?.durationMs ?? (options?.onUndo ? 6000 : 3800);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-20 md:bottom-5 right-4 left-4 md:left-auto z-[70] flex flex-col gap-2 md:w-[372px] pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={RW_SPRING}
              role={t.variant === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex items-center gap-2.5 rounded-[12px] border px-3.5 py-3 text-[13px] font-medium rw-glass-dark text-[#FAF8F5] border-[#265048]"
            >
              {t.variant === 'success' && (
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-[6px] bg-[#D1FAE5] text-[#0B1F1C] shrink-0">
                  <FlatCheck size={12} strokeWidth={3} />
                </span>
              )}
              {t.variant === 'error' && (
                <AlertTriangle
                  className="w-4 h-4 text-[#FCA5A5] shrink-0"
                  aria-hidden="true"
                />
              )}
              {t.variant === 'info' && (
                <Info
                  className="w-4 h-4 text-[#5EEAD4] shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="flex-1 leading-snug">{t.message}</span>
              {t.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = t.onUndo;
                    dismiss(t.id);
                    if (fn) void fn();
                  }}
                  className="rw-press shrink-0 rounded-[6px] border border-[#244E47] bg-[#163631] px-2.5 py-1 text-[12px] font-semibold text-[#D1FAE5] hover:bg-[#1E4740] cursor-pointer"
                >
                  {t.undoLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="shrink-0 p-1 rounded-[6px] text-[#84A39D] hover:text-[#FAF8F5] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
