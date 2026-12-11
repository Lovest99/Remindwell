import type { Transition, Variants } from 'motion/react';

export const RW_EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const RW_SPRING: Transition = {
  type: 'spring',
  stiffness: 440,
  damping: 34,
  mass: 0.85,
};

export const RW_SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 38,
  mass: 0.72,
};

export const RW_QUICK_TRANSITION: Transition = {
  duration: 0.18,
  ease: RW_EASE_OUT,
};

export const RW_OVERLAY_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.18, ease: RW_EASE_OUT } },
  exit: { opacity: 0, transition: { duration: 0.14, ease: RW_EASE_OUT } },
};

export const RW_MODAL_VARIANTS: Variants = {
  hidden: { opacity: 0, scale: 0.965, y: 10 },
  visible: { opacity: 1, scale: 1, y: 0, transition: RW_SPRING },
  exit: { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.14, ease: RW_EASE_OUT } },
};

export const RW_CONTENT_SWAP: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: RW_EASE_OUT } },
  exit: { opacity: 0, y: -4, transition: { duration: 0.12, ease: RW_EASE_OUT } },
};
