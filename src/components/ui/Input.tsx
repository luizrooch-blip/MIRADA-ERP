import React, { forwardRef } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  success?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onClear?: () => void;
  fullWidth?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  label,
  helperText,
  error,
  success,
  leftIcon,
  rightIcon,
  onClear,
  fullWidth = true,
  className = '',
  id,
  value,
  disabled,
  ...props
}, ref) => {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  const hasError = Boolean(error);
  const hasSuccess = Boolean(success);

  return (
    <div className={`${fullWidth ? 'w-full' : ''} text-left space-y-1`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold text-[var(--fg-secondary)] tracking-tight"
        >
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {leftIcon && (
          <div className="absolute left-3 text-[var(--fg-subtle)] pointer-events-none flex items-center justify-center shrink-0">
            {leftIcon}
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          value={value}
          disabled={disabled}
          className={`
            w-full bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-xs sm:text-sm rounded-xl
            border transition-all duration-150 py-2.5
            ${leftIcon ? 'pl-9' : 'pl-3.5'}
            ${rightIcon || onClear || hasError || hasSuccess ? 'pr-9' : 'pr-3.5'}
            ${hasError
              ? 'border-rose-400 focus:border-rose-500 focus:ring-3 focus:ring-rose-500/15'
              : hasSuccess
              ? 'border-emerald-400 focus:border-emerald-500 focus:ring-3 focus:ring-emerald-500/15'
              : 'border-[var(--input-border)] hover:border-[var(--border-strong)] focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]'}
            ${disabled ? 'bg-[var(--surface-subtle)] text-[var(--fg-subtle)] cursor-not-allowed' : ''}
            focus:outline-none shadow-2xs
            ${className}
          `}
          {...props}
        />

        <div className="absolute right-2.5 flex items-center gap-1">
          {onClear && value && !disabled && (
            <button
              type="button"
              onClick={onClear}
              className="p-1 rounded-md text-[var(--fg-subtle)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              title="Limpar campo"
            >
              <X size={14} />
            </button>
          )}

          {hasError && (
            <AlertCircle size={16} className="text-rose-500 shrink-0" />
          )}

          {hasSuccess && !hasError && (
            <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
          )}

          {!hasError && !hasSuccess && rightIcon && (
            <div className="text-[var(--fg-subtle)] flex items-center justify-center pointer-events-none">
              {rightIcon}
            </div>
          )}
        </div>
      </div>

      {hasError && (
        <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1 font-medium mt-0.5">
          {error}
        </p>
      )}

      {!hasError && hasSuccess && (
        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium mt-0.5">
          {success}
        </p>
      )}

      {!hasError && !hasSuccess && helperText && (
        <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
          {helperText}
        </p>
      )}
    </div>
  );
});

Input.displayName = 'Input';
