import React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'mint';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonTone = 'auto' | 'light' | 'dark';

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  tone?: ButtonTone;
  className?: string;
}

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  tone = 'auto',
  className = '',
}: ButtonStyleOptions = {}): string {
  const base =
    'rw-press inline-flex items-center justify-center gap-2 font-medium rounded-[8px] transition-colors duration-150 select-none cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]';

  const sizeMap: Record<ButtonSize, string> = {
    sm: 'min-h-[36px] px-3 py-1.5 text-[13px] leading-tight',
    md: 'min-h-[42px] px-4 py-2 text-[14px] leading-tight',
    lg: 'min-h-[48px] px-5.5 py-2.5 text-[15px] leading-tight',
  };

  let variantCls = '';

  if (tone === 'dark') {
    const darkMap: Record<ButtonVariant, string> = {
      primary:
        'rw-gloss-btn bg-gradient-to-b from-[#138A80] to-[#0F766E] text-[#FAF8F5] hover:from-[#179B90] hover:to-[#118077] border border-[#22A89C]',
      secondary:
        'bg-gradient-to-b from-[#112A25] to-[#0B1E1A] text-[#FAF8F5] hover:from-[#173630] hover:to-[#112924] border border-[#22473F] hover:border-[#32655A] shadow-[inset_0_1px_0_rgba(167,243,208,0.09)]',
      ghost:
        'bg-transparent text-[#9DB5AF] hover:bg-[#122B27]/85 hover:text-[#FAF8F5] border border-transparent',
      danger:
        'rw-gloss-btn bg-gradient-to-b from-[#C82323] to-[#B91C1C] text-[#FAF8F5] hover:from-[#DC2626] hover:to-[#991B1B] border border-[#EF4444]/60',
      mint:
        'rw-gloss-btn bg-gradient-to-b from-[#DCFCE7] to-[#A7F3D0] text-[#071412] hover:from-[#ECFDF5] hover:to-[#86EFAC] border border-[#A7F3D0] font-semibold',
    };
    variantCls = darkMap[variant];
  } else if (tone === 'light') {
    const lightMap: Record<ButtonVariant, string> = {
      primary:
        'rw-gloss-btn bg-gradient-to-b from-[#13877D] to-[#0F766E] text-[#FAF8F5] hover:from-[#159489] hover:to-[#0C615B] border border-[#0F766E]',
      secondary:
        'bg-gradient-to-b from-[#FFFFFF] to-[#F7F3EB] text-[#0B1F1C] hover:from-[#FFFFFF] hover:to-[#EFEAE0] border border-[#DFD7C8] hover:border-[#C7BEB0] shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_1px_3px_rgba(11,31,28,0.05)]',
      ghost:
        'bg-transparent text-[#465B56] hover:bg-[#F2EDE3]/80 hover:text-[#0B1F1C] border border-transparent',
      danger:
        'rw-gloss-btn bg-gradient-to-b from-[#C82323] to-[#B91C1C] text-[#FAF8F5] hover:from-[#DC2626] hover:to-[#991B1B] border border-[#B91C1C]',
      mint:
        'rw-gloss-btn bg-gradient-to-b from-[#DCFCE7] to-[#A7F3D0] text-[#0B1F1C] hover:from-[#ECFDF5] hover:to-[#86EFAC] border border-[#A7F3D0] font-semibold',
    };
    variantCls = lightMap[variant];
  } else {
    const autoMap: Record<ButtonVariant, string> = {
      primary:
        'rw-gloss-btn bg-gradient-to-b from-[#13877D] to-[#0F766E] text-[#FAF8F5] hover:from-[#159489] hover:to-[#0C615B] border border-[#0F766E] dark:border-[#22A89C]',
      secondary:
        'bg-gradient-to-b from-[#FFFFFF] to-[#F7F3EB] text-[#0B1F1C] hover:to-[#EFEAE0] border border-[#DFD7C8] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] dark:from-[#112A25] dark:to-[#0B1E1A] dark:text-[#FAF8F5] dark:hover:from-[#173630] dark:hover:to-[#112924] dark:border-[#22473F] dark:shadow-[inset_0_1px_0_rgba(167,243,208,0.09)]',
      ghost:
        'bg-transparent text-[#465B56] hover:bg-[#F2EDE3]/80 hover:text-[#0B1F1C] border border-transparent dark:text-[#9DB5AF] dark:hover:bg-[#122B27]/85 dark:hover:text-[#FAF8F5]',
      danger:
        'rw-gloss-btn bg-gradient-to-b from-[#C82323] to-[#B91C1C] text-[#FAF8F5] hover:from-[#DC2626] hover:to-[#991B1B] border border-[#B91C1C] dark:border-[#EF4444]/60',
      mint:
        'rw-gloss-btn bg-gradient-to-b from-[#DCFCE7] to-[#A7F3D0] text-[#071412] hover:from-[#ECFDF5] hover:to-[#86EFAC] border border-[#A7F3D0] font-semibold',
    };
    variantCls = autoMap[variant];
  }

  return `${base} ${sizeMap[size]} ${variantCls} ${fullWidth ? 'w-full' : ''} ${className}`.trim();
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    ButtonStyleOptions {
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  tone = 'auto',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, fullWidth, tone, className })}
      {...rest}
    >
      {loading && (
        <span
          className="inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
