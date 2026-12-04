import React from 'react';
import { PackageOpen } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: React.ReactNode;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  action,
  secondaryActionLabel,
  onSecondaryAction,
  className = '',
}) => {
  return (
    <div className={`py-12 px-4 text-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] flex flex-col items-center justify-center max-w-lg mx-auto ${className}`}>
      <div className="w-12 h-12 rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] flex items-center justify-center text-[var(--primary)] mb-3 shadow-2xs">
        {icon || <PackageOpen size={24} />}
      </div>

      <h4 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight mb-1">
        {title}
      </h4>

      {description && (
        <p className="text-xs sm:text-sm text-[var(--fg-muted)] max-w-sm mb-5 leading-relaxed">
          {description}
        </p>
      )}

      {action ? (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {action}
        </div>
      ) : (actionLabel || secondaryActionLabel) ? (
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button variant="outline" size="sm" onClick={onSecondaryAction}>
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
};
