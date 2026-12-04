import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  placement?: 'right' | 'left';
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  placement = 'right',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-[var(--overlay)] backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
      />

      <div className={`fixed inset-y-0 ${placement === 'right' ? 'right-0' : 'left-0'} flex max-w-full`}>
        <div
          className={`
            w-screen ${sizeClasses[size]} bg-[var(--surface)] text-[var(--fg)] shadow-[var(--shadow-elevated)] border-l border-[var(--border)]
            flex flex-col h-full overflow-hidden transition-transform duration-300 ease-out
          `}
        >
          <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-4 shrink-0">
            <div>
              {title && (
                <h3 className="text-base sm:text-lg font-bold text-[var(--fg)] tracking-tight">
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-xs text-[var(--fg-muted)] mt-1">
                  {description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shrink-0"
              aria-label="Fechar gaveta"
            >
              <X size={18} />
            </button>
          </div>

          <div className="px-5 py-4 sm:px-6 sm:py-5 overflow-y-auto flex-1 text-[var(--fg)]">
            {children}
          </div>

          {footer && (
            <div className="px-5 py-3 sm:px-6 sm:py-4 bg-[var(--surface-subtle)] border-t border-[var(--border-subtle)] shrink-0">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
