import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showCloseButton?: boolean;
  className?: string;
}

const sizeClasses = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-[95vw] sm:max-w-6xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  description,
  children,
  footer,
  size = 'md',
  showCloseButton = true,
  className = '',
}) => {
  const effectiveDescription = description || subtitle;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div
        className="fixed inset-0 bg-[var(--overlay)] backdrop-blur-sm transition-opacity duration-200"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        className={`
          relative w-full ${sizeClasses[size]} bg-[var(--surface)] text-[var(--fg)] rounded-t-3xl sm:rounded-3xl shadow-[var(--shadow-elevated)]
          border border-[var(--border)] overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[90vh] z-10
          animate-slide-in-up pb-safe ${className}
        `}
      >
        <div className="pt-2.5 pb-0.5 flex justify-center sm:hidden shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[var(--border-strong)]" />
        </div>

        {(title || showCloseButton) && (
          <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0 flex-1">
              {title && (
                <h3 className="text-base sm:text-lg font-bold text-[var(--fg)] tracking-tight leading-snug">
                  {title}
                </h3>
              )}
              {effectiveDescription && (
                <p className="text-xs sm:text-sm text-[var(--fg-muted)] mt-1">
                  {effectiveDescription}
                </p>
              )}
            </div>

            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}

        <div className="px-4 py-4 sm:px-6 sm:py-5 overflow-y-auto flex-1 text-[var(--fg)]">
          {children}
        </div>

        {footer && (
          <div className="px-4 py-3 sm:px-6 sm:py-4 bg-[var(--surface-subtle)] border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ModalFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <div
      className={`px-4 py-3 sm:px-6 sm:py-4 bg-[var(--surface-subtle)] border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-end gap-2.5 shrink-0 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
