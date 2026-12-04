import React from 'react';
import type { DischubPaymentMethod } from '../core/schemas/remindwell';

export interface PaymentMethodMeta {
  id: DischubPaymentMethod;
  name: string;
  shortDesc: string;
  subtitle: string;
  type: 'mobile_money' | 'card';
  category: 'mobile_money' | 'card';
  placeholder: string;
  inputLabel: string;
  brandAccent: string;
}

export const DISCHUB_METHODS: Record<DischubPaymentMethod, PaymentMethodMeta> = {
  ecocash: {
    id: 'ecocash',
    name: 'EcoCash',
    shortDesc: 'Instant USSD PIN push',
    subtitle: 'Instant USSD PIN push',
    type: 'mobile_money',
    category: 'mobile_money',
    placeholder: '077 241 8810',
    inputLabel: 'EcoCash mobile number',
    brandAccent: '#0052A5',
  },
  innbucks: {
    id: 'innbucks',
    name: 'InnBucks',
    shortDesc: 'Mobile wallet approval',
    subtitle: 'Mobile wallet approval',
    type: 'mobile_money',
    category: 'mobile_money',
    placeholder: '077 509 1142',
    inputLabel: 'InnBucks wallet number',
    brandAccent: '#0057FF',
  },
  onemoney: {
    id: 'onemoney',
    name: 'OneMoney',
    shortDesc: 'NetOne mobile money',
    subtitle: 'NetOne mobile money',
    type: 'mobile_money',
    category: 'mobile_money',
    placeholder: '071 892 3304',
    inputLabel: 'OneMoney mobile number',
    brandAccent: '#F37021',
  },
  omari: {
    id: 'omari',
    name: "O'mari",
    shortDesc: 'Old Mutual wallet',
    subtitle: 'Old Mutual wallet',
    type: 'mobile_money',
    category: 'mobile_money',
    placeholder: '078 334 9021',
    inputLabel: "O'mari wallet number",
    brandAccent: '#009677',
  },
  zimswitch: {
    id: 'zimswitch',
    name: 'ZimSwitch',
    shortDesc: 'Local bank ZIPIT / debit',
    subtitle: 'Local bank ZIPIT / debit',
    type: 'card',
    category: 'card',
    placeholder: '•••• •••• •••• 4821',
    inputLabel: 'ZimSwitch card or ZIPIT ref',
    brandAccent: '#C8102E',
  },
  visa: {
    id: 'visa',
    name: 'Visa',
    shortDesc: 'Debit & credit card',
    subtitle: 'Debit & credit card',
    type: 'card',
    category: 'card',
    placeholder: '4532 •••• •••• 8910',
    inputLabel: 'Visa card number',
    brandAccent: '#1A1F71',
  },
  mastercard: {
    id: 'mastercard',
    name: 'Mastercard',
    shortDesc: 'Debit & credit card',
    subtitle: 'Debit & credit card',
    type: 'card',
    category: 'card',
    placeholder: '5412 •••• •••• 2204',
    inputLabel: 'Mastercard number',
    brandAccent: '#EB001B',
  },
};

export const ALL_DISCHUB_METHOD_IDS: DischubPaymentMethod[] = [
  'ecocash',
  'innbucks',
  'onemoney',
  'omari',
  'zimswitch',
  'visa',
  'mastercard',
];

export function DischubLogo({
  className = '',
  dark = false,
  compact = false,
}: {
  className?: string;
  dark?: boolean;
  compact?: boolean;
}) {
  const heightCls = compact ? 'h-5' : 'h-6';
  return (
    <span className={`inline-flex items-center gap-2 select-none ${heightCls} ${className}`}>
      <svg viewBox="0 0 28 28" fill="none" className="h-full w-auto shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="dischubGrad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="55%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <rect width="28" height="28" rx="8" fill="url(#dischubGrad)" />
        <path
          d="M8.5 9.5h5.2c3.2 0 5.3 1.9 5.3 4.5s-2.1 4.5-5.3 4.5H8.5V9.5Z"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <circle cx="13.2" cy="14" r="1.7" fill="#5EEAD4" />
      </svg>
      <span
        className={`font-bold tracking-tight leading-none ${
          compact ? 'text-[14px]' : 'text-[15px]'
        } ${dark ? 'text-white' : 'text-slate-900'}`}
      >
        Dischub
        <span className={`font-semibold ${dark ? 'text-teal-300' : 'text-teal-700'}`}>Pay</span>
      </span>
    </span>
  );
}

export function PaymentMethodLogo({
  method,
  size = 'md',
}: {
  method: DischubPaymentMethod;
  size?: 'sm' | 'md' | 'lg';
}) {
  const boxClass =
    size === 'sm'
      ? 'h-6 w-12 rounded-md'
      : size === 'lg'
      ? 'h-10 w-[72px] rounded-xl'
      : 'h-8 w-14 rounded-lg';

  switch (method) {
    case 'ecocash':
      return (
        <span
          className={`${boxClass} bg-white border border-slate-200/90 inline-flex items-center justify-center px-1.5 shrink-0 shadow-2xs`}
          aria-label="EcoCash"
        >
          <svg viewBox="0 0 76 24" className="w-full h-auto" fill="none">
            <circle cx="9" cy="12" r="6.5" fill="#0052A5" />
            <path d="M6.2 12.2h5.6M9 9.4l2.8 2.8-2.8 2.8" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <text x="19" y="15.5" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="10.2" fill="#0052A5" letterSpacing="-0.3">
              Eco
            </text>
            <text x="38.5" y="15.5" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="10.2" fill="#E31B23" letterSpacing="-0.3">
              Cash
            </text>
          </svg>
        </span>
      );

    case 'innbucks':
      return (
        <span
          className={`${boxClass} bg-[#0046D5] border border-[#0039B3] inline-flex items-center justify-center px-1.5 shrink-0 shadow-2xs`}
          aria-label="InnBucks"
        >
          <svg viewBox="0 0 78 24" className="w-full h-auto" fill="none">
            <rect x="3" y="6" width="11" height="12" rx="3" fill="#A3E635" />
            <path d="M6.5 10.5h4M6.5 13.5h2.5" stroke="#0039B3" strokeWidth="1.6" strokeLinecap="round" />
            <text x="17.5" y="15.4" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="10" fill="#FFFFFF" letterSpacing="-0.25">
              InnBucks
            </text>
          </svg>
        </span>
      );

    case 'onemoney':
      return (
        <span
          className={`${boxClass} bg-[#FFF7ED] border border-[#FDBA74]/80 inline-flex items-center justify-center px-1.5 shrink-0 shadow-2xs`}
          aria-label="OneMoney"
        >
          <svg viewBox="0 0 82 24" className="w-full h-auto" fill="none">
            <circle cx="9.5" cy="12" r="6.5" fill="#F37021" />
            <text x="7" y="15.5" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="10" fill="#FFFFFF">
              1
            </text>
            <text x="19" y="15.3" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="9.4" fill="#1E293B" letterSpacing="-0.2">
              One
            </text>
            <text x="39.5" y="15.3" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="9.4" fill="#EA580C" letterSpacing="-0.2">
              Money
            </text>
          </svg>
        </span>
      );

    case 'omari':
      return (
        <span
          className={`${boxClass} bg-[#009677] border border-[#007D63] inline-flex items-center justify-center px-1.5 shrink-0 shadow-2xs`}
          aria-label="O'mari"
        >
          <svg viewBox="0 0 72 24" className="w-full h-auto" fill="none">
            <circle cx="11" cy="12" r="5.5" stroke="#A7F3D0" strokeWidth="2.2" />
            <text x="20.5" y="15.6" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="11" fill="#FFFFFF" letterSpacing="-0.2">
              O&apos;mari
            </text>
          </svg>
        </span>
      );

    case 'zimswitch':
      return (
        <span
          className={`${boxClass} bg-white border border-slate-200/90 inline-flex items-center justify-center px-1.5 shrink-0 shadow-2xs`}
          aria-label="ZimSwitch"
        >
          <svg viewBox="0 0 84 24" className="w-full h-auto" fill="none">
            <path d="M4 8.5h11l-3.5 3.5L15 15.5H4l3.5-3.5L4 8.5Z" fill="#C8102E" />
            <circle cx="15.5" cy="8.5" r="2" fill="#EAB308" />
            <circle cx="15.5" cy="15.5" r="2" fill="#16A34A" />
            <text x="20.5" y="15.2" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="9.6" fill="#0F172A" letterSpacing="-0.25">
              ZimSwitch
            </text>
          </svg>
        </span>
      );

    case 'visa':
      return (
        <span
          className={`${boxClass} bg-white border border-slate-200/90 inline-flex items-center justify-center px-1.5 shrink-0 shadow-2xs`}
          aria-label="Visa"
        >
          <svg viewBox="0 0 64 22" className="w-full h-auto" fill="none">
            <path d="M8 6.5h6l-1.2 2.4H8V6.5Z" fill="#F7B600" />
            <text
              x="14"
              y="16.5"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="14.5"
              fill="#1A1F71"
              letterSpacing="0.5"
            >
              VISA
            </text>
          </svg>
        </span>
      );

    case 'mastercard':
      return (
        <span
          className={`${boxClass} bg-[#0F172A] border border-slate-800 inline-flex items-center justify-center px-2 shrink-0 shadow-2xs`}
          aria-label="Mastercard"
        >
          <svg viewBox="0 0 46 26" className="h-[72%] w-auto" fill="none">
            <circle cx="16.5" cy="13" r="9.5" fill="#EB001B" />
            <circle cx="29.5" cy="13" r="9.5" fill="#F79E1B" />
            <path
              d="M23 5.6a9.5 9.5 0 0 1 0 14.8 9.5 9.5 0 0 1 0-14.8Z"
              fill="#FF5F00"
            />
          </svg>
        </span>
      );
  }
}
