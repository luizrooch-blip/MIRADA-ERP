import React from 'react';
import { cn } from '../../lib/utils';
import { AnimatedMetric } from './MotionPrimitives';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  flashlight?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingStyles = {
  none: '',
  sm: 'p-3 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(({
  children,
  hoverable = false,
  flashlight = false,
  padding = 'md',
  className = '',
  ...props
}, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        'bg-[var(--surface)] text-[var(--fg)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow-card)] relative',
        flashlight && 'flashlight-card group',
        hoverable && !flashlight && 'erp-card-hover',
        paddingStyles[padding],
        className
      )}
      {...props}
    >
      {flashlight && <div className="flashlight-border" />}
      {children}
    </div>
  );
});

Card.displayName = 'Card';

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <div className={`flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)] mb-4 ${className}`} {...props}>
    {children}
  </div>
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <h3 className={`text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight flex items-center gap-2 ${className}`} {...props}>
    {children}
  </h3>
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <p className={`text-xs text-[var(--fg-muted)] mt-0.5 ${className}`} {...props}>
    {children}
  </p>
);

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <div className={`space-y-4 ${className}`} {...props}>
    {children}
  </div>
);

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className = '',
  ...props
}) => (
  <div className={`pt-3 border-t border-[var(--border-subtle)] mt-4 flex flex-wrap items-center justify-end gap-2.5 ${className}`} {...props}>
    {children}
  </div>
);

export interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  trend?: {
    value: string | number;
    positive?: boolean;
    label?: string;
  };
  variant?: 'default' | 'gold' | 'emerald' | 'rose' | 'sky' | 'warning';
  onClick?: () => void;
  className?: string;
}

const statVariantStyles = {
  default: 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]',
  gold: 'border-[var(--primary-soft-border)] bg-[var(--surface)] text-[var(--fg)]',
  warning: 'border-amber-500/25 bg-[var(--surface)] text-[var(--fg)]',
  emerald: 'border-emerald-500/25 bg-[var(--surface)] text-[var(--fg)]',
  rose: 'border-rose-500/25 bg-[var(--surface)] text-[var(--fg)]',
  sky: 'border-sky-500/25 bg-[var(--surface)] text-[var(--fg)]',
};

const statIconStyles = {
  default: 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] border border-[var(--border-subtle)]',
  gold: 'bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)]',
  warning: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/20',
  emerald: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
  rose: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/20',
  sky: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border border-sky-500/20',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  description,
  icon,
  trend,
  variant = 'default',
  onClick,
  className = '',
}) => {
  const effectiveSubtitle = subtitle || description;
  const renderedValue =
    typeof value === 'string' || typeof value === 'number' ? (
      <AnimatedMetric value={value} />
    ) : (
      value
    );

  return (
    <div
      onClick={onClick}
      className={cn(
        'rounded-2xl border p-3.5 sm:p-5 shadow-[var(--shadow-card)] relative overflow-hidden flex flex-col justify-between transition-all duration-180',
        onClick ? 'cursor-pointer erp-card-hover' : '',
        statVariantStyles[variant] || statVariantStyles.default,
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
        <div className="flex items-center gap-2 min-w-0">
          {icon && (
            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${statIconStyles[variant] || statIconStyles.default}`}>
              {icon}
            </div>
          )}
          <p className="text-[11px] sm:text-xs font-semibold text-[var(--fg-muted)] truncate">
            {title}
          </p>
        </div>
        {onClick && (
          <span className="w-6 h-6 rounded-full border border-[var(--border)] text-[var(--fg-subtle)] flex items-center justify-center shrink-0 text-[10px]">
            ↗
          </span>
        )}
      </div>

      <div className="min-w-0">
        <div className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--fg)] font-mono tabular-nums truncate">
          {renderedValue}
        </div>
        {effectiveSubtitle && (
          <p className="text-[11px] font-medium text-[var(--fg-muted)] mt-1 truncate">
            {effectiveSubtitle}
          </p>
        )}
      </div>

      {trend && (
        <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center gap-1.5 text-xs">
          <span className={`font-semibold font-mono tabular-nums ${trend.positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {trend.value}
          </span>
          {trend.label && (
            <span className="text-[var(--fg-subtle)] truncate">{trend.label}</span>
          )}
        </div>
      )}
    </div>
  );
};
