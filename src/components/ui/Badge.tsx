import React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export type BadgeVariant =
  | 'neutral'
  | 'success'
  | 'emerald'
  | 'warning'
  | 'danger'
  | 'destructive'
  | 'info'
  | 'gold'
  | 'purple'
  | 'primary'
  | 'secondary';

export type BadgeSize = 'xs' | 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant | string;
  size?: BadgeSize;
  dot?: boolean;
  icon?: React.ReactNode;
  pill?: boolean;
}

export const badgeVariants = cva(
  'inline-flex items-center border select-none whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        neutral: 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] border-[var(--border)]',
        secondary: 'bg-[var(--secondary-soft)] text-[var(--fg)] border-[var(--border)]',
        success: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
        emerald: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
        warning: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25',
        danger: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
        destructive: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
        info: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
        gold: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-soft-border)]',
        primary: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-soft-border)]',
        purple: 'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25',
      },
      size: {
        xs: 'text-[10px] px-1.5 py-0.5 gap-1 leading-tight font-medium',
        sm: 'text-[11px] px-2 py-0.5 gap-1.5 leading-tight font-medium',
        md: 'text-xs px-2.5 py-1 gap-1.5 leading-tight font-semibold',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      size: 'sm',
    },
  }
);

const dotColors: Record<string, string> = {
  neutral: 'bg-[var(--fg-muted)]',
  secondary: 'bg-[var(--secondary)]',
  success: 'bg-emerald-500',
  emerald: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  destructive: 'bg-rose-500',
  info: 'bg-sky-500',
  gold: 'bg-[var(--primary)]',
  primary: 'bg-[var(--primary)]',
  purple: 'bg-purple-500',
};

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'sm',
  dot = false,
  icon,
  pill = false,
  className,
  ...props
}) => {
  const safeVariant = (variant && variant in dotColors ? variant : 'neutral') as BadgeVariant;

  return (
    <span
      className={cn(
        badgeVariants({ variant: safeVariant, size }),
        pill ? 'rounded-full' : 'rounded-md',
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColors[safeVariant])} />
      )}
      {icon && (
        <span className="shrink-0 inline-flex items-center text-current">{icon}</span>
      )}
      <span className="truncate">{children}</span>
    </span>
  );
};
