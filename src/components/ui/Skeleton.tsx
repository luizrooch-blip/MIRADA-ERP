import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular' | 'card';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  variant = 'text',
  width,
  height,
  className = '',
  style,
  ...props
}) => {
  const getVariantClasses = () => {
    switch (variant) {
      case 'circular':
        return 'rounded-full';
      case 'card':
        return 'rounded-2xl h-32 w-full';
      case 'rectangular':
        return 'rounded-xl';
      case 'text':
      default:
        return 'rounded-md h-4 w-full';
    }
  };

  return (
    <div
      className={`skeleton-shimmer bg-[var(--surface-hover)] ${getVariantClasses()} ${className}`}
      style={{
        width,
        height,
        ...style,
      }}
      {...props}
    />
  );
};

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 4,
}) => {
  return (
    <div className="w-full space-y-2.5 p-4 bg-[var(--surface)] rounded-2xl border border-[var(--border)]">
      <div className="h-6 skeleton-shimmer bg-[var(--surface-hover)] rounded-lg w-1/3 sm:w-1/4 mb-4" />
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-3 sm:gap-4 py-2 border-b border-[var(--border-subtle)] last:border-none">
          {Array.from({ length: cols }).map((_, c) => (
            <div
              key={c}
              className="h-4 skeleton-shimmer bg-[var(--surface-subtle)] rounded"
              style={{ width: `${100 / cols}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};
