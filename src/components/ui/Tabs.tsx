import React from 'react';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  badgeVariant?: 'neutral' | 'gold' | 'rose' | 'emerald';
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  variant?: 'pills' | 'underline';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  variant = 'pills',
  size = 'md',
  fullWidth = false,
  className = '',
}) => {
  if (variant === 'underline') {
    return (
      <div className={`border-b border-[var(--border)] overflow-x-auto no-scrollbar ${className}`}>
        <nav className="flex space-x-6 min-w-max">
          {tabs.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={tab.disabled}
                onClick={() => onChange(tab.id)}
                className={`
                  flex items-center gap-2 py-3 border-b-2 font-medium text-xs sm:text-sm transition-colors whitespace-nowrap cursor-pointer
                  disabled:opacity-40 disabled:cursor-not-allowed
                  ${isActive
                    ? 'border-[var(--primary)] text-[var(--fg)] font-bold'
                    : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)]'}
                `}
              >
                {tab.icon && <span className={`shrink-0 ${isActive ? 'text-[var(--primary)]' : ''}`}>{tab.icon}</span>}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className={`text-[10px] font-bold font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                      : 'bg-[var(--surface-subtle)] text-[var(--fg-muted)] border border-[var(--border-subtle)]'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <div className={`overflow-x-auto pb-1 no-scrollbar ${className}`}>
      <div className={`flex bg-[var(--surface-subtle)] p-1 rounded-xl border border-[var(--border)] gap-1 min-w-max ${fullWidth ? 'w-full' : ''}`}>
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={tab.disabled}
              onClick={() => onChange(tab.id)}
              className={`
                flex items-center justify-center gap-1.5 rounded-lg transition-all duration-150 cursor-pointer whitespace-nowrap select-none
                ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm'}
                ${fullWidth ? 'flex-1' : ''}
                disabled:opacity-40 disabled:cursor-not-allowed
                ${isActive
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] font-bold shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] font-medium'}
              `}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className={`text-[10px] font-bold font-mono tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                  isActive
                    ? 'bg-black/15 text-current'
                    : 'bg-[var(--surface)] text-[var(--fg-muted)] border border-[var(--border-subtle)]'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
