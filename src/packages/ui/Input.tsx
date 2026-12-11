import React, { useId } from 'react';

interface BaseFieldProps {
  label: string;
  hideLabel?: boolean;
  error?: string;
  hint?: string;
  wrapperClassName?: string;
}

export interface TextInputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    BaseFieldProps {
  leftIcon?: React.ReactNode;
}

export function TextInput({
  label,
  hideLabel = false,
  error,
  hint,
  leftIcon,
  className = '',
  wrapperClassName = '',
  id,
  ...rest
}: TextInputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const descId = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${wrapperClassName}`}>
      <label
        htmlFor={inputId}
        className={
          hideLabel
            ? 'sr-only'
            : 'text-[13px] font-medium text-[#0B1F1C] dark:text-[#C5DAD5]'
        }
      >
        {label}
        {rest.required && (
          <span className="text-[#B91C1C] dark:text-[#FCA5A5] ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[#5A6C68] dark:text-[#78938C]">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={descId}
          className={`w-full min-h-[42px] rounded-[8px] border bg-[#FFFFFF] text-[#0B1F1C] placeholder:text-[#788A86] text-[15px] sm:text-[14px] px-3.5 py-2 transition-all focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 dark:bg-[#071412] dark:text-[#FAF8F5] dark:placeholder:text-[#5F7A73] dark:focus:border-[#5EEAD4] dark:focus:ring-[#5EEAD4]/15 ${
            leftIcon ? 'pl-9' : ''
          } ${
            error
              ? 'border-[#B91C1C] dark:border-[#F87171]'
              : 'border-[#DFD7C8] dark:border-[#1A3933]'
          } ${className}`}
          {...rest}
        />
      </div>
      {error && (
        <p id={`${inputId}-err`} role="alert" className="text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={`${inputId}-hint`} className="text-[12px] text-[#5A6C68] dark:text-[#78938C]">
          {hint}
        </p>
      )}
    </div>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectInputProps
  extends React.SelectHTMLAttributes<HTMLSelectElement>,
    BaseFieldProps {
  options: SelectOption[];
}

export function SelectInput({
  label,
  hideLabel = false,
  error,
  hint,
  options,
  className = '',
  wrapperClassName = '',
  id,
  ...rest
}: SelectInputProps) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div className={`flex flex-col gap-1.5 ${wrapperClassName}`}>
      <label
        htmlFor={selectId}
        className={
          hideLabel
            ? 'sr-only'
            : 'text-[13px] font-medium text-[#0B1F1C] dark:text-[#C5DAD5]'
        }
      >
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        className={`w-full min-h-[42px] rounded-[8px] border bg-[#FFFFFF] text-[#0B1F1C] text-[15px] sm:text-[14px] px-3 py-2 transition-all focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 dark:bg-[#071412] dark:text-[#FAF8F5] dark:focus:border-[#5EEAD4] dark:focus:ring-[#5EEAD4]/15 ${
          error
            ? 'border-[#B91C1C] dark:border-[#F87171]'
            : 'border-[#DFD7C8] dark:border-[#1A3933]'
        } ${className}`}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-[12px] text-[#5A6C68] dark:text-[#78938C]">{hint}</p>
      )}
    </div>
  );
}

export interface TextareaInputProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    BaseFieldProps {}

export function TextareaInput({
  label,
  hideLabel = false,
  error,
  hint,
  className = '',
  wrapperClassName = '',
  id,
  ...rest
}: TextareaInputProps) {
  const autoId = useId();
  const areaId = id ?? autoId;

  return (
    <div className={`flex flex-col gap-1.5 ${wrapperClassName}`}>
      <label
        htmlFor={areaId}
        className={
          hideLabel
            ? 'sr-only'
            : 'text-[13px] font-medium text-[#0B1F1C] dark:text-[#C5DAD5]'
        }
      >
        {label}
      </label>
      <textarea
        id={areaId}
        aria-invalid={error ? true : undefined}
        className={`w-full rounded-[8px] border bg-[#FFFFFF] text-[#0B1F1C] placeholder:text-[#788A86] text-[15px] sm:text-[14px] px-3.5 py-2.5 transition-all focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 dark:bg-[#071412] dark:text-[#FAF8F5] dark:placeholder:text-[#5F7A73] dark:focus:border-[#5EEAD4] dark:focus:ring-[#5EEAD4]/15 ${
          error
            ? 'border-[#B91C1C] dark:border-[#F87171]'
            : 'border-[#DFD7C8] dark:border-[#1A3933]'
        } ${className}`}
        {...rest}
      />
      {error && (
        <p role="alert" className="text-[12px] text-[#B91C1C] dark:text-[#FCA5A5]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-[12px] text-[#5A6C68] dark:text-[#78938C]">{hint}</p>
      )}
    </div>
  );
}

export interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleSwitchProps) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="text-[14px] font-medium text-[#0B1F1C] dark:text-[#FAF8F5] cursor-pointer"
        >
          {label}
        </label>
        {description && (
          <p className="text-[12px] text-[#5A6C68] dark:text-[#78938C] mt-0.5">
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${
          checked
            ? 'bg-[#0F766E] border-[#19998E]'
            : 'bg-[#E4DDD0] border-[#CFC6B6] dark:bg-[#122B27] dark:border-[#1A3933]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-[#FAF8F5] transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
