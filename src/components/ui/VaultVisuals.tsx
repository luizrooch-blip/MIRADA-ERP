import React from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { AnimatedMetric } from './MotionPrimitives';

/* -------------------------------------------------------------
   1. VAULT HEADER BAR (Search inline + Utility Icons + Primary CTA)
   ------------------------------------------------------------- */
export interface VaultHeaderProps {
  title: string;
  subtitle?: string;
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  utilities?: React.ReactNode;
  primaryAction?: React.ReactNode;
  extraBanner?: React.ReactNode;
}

export const VaultHeader: React.FC<VaultHeaderProps> = ({
  title,
  subtitle,
  search,
  onSearchChange,
  searchPlaceholder = 'Pesquisar aqui...',
  utilities,
  primaryAction,
  extraBanner,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-3.5 pb-3.5 border-b border-[var(--border)]">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)] truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-[var(--fg-muted)] mt-0.5 line-clamp-2 sm:truncate max-w-2xl">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto shrink-0">
          {onSearchChange && (
            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)] pointer-events-none"
              />
              <input
                type="text"
                value={search || ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-[var(--input-bg)] pl-9 pr-8 py-2.5 sm:py-2 text-sm sm:text-xs rounded-xl border border-[var(--input-border)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] shadow-2xs min-h-[42px] sm:min-h-0"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)] hover:text-[var(--fg)] p-1 rounded cursor-pointer"
                  title="Limpar busca"
                  aria-label="Limpar busca"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          {(utilities || primaryAction) && (
            <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
              {utilities && <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">{utilities}</div>}
              {primaryAction}
            </div>
          )}
        </div>
      </div>

      {extraBanner}
    </div>
  );
};

/* -------------------------------------------------------------
   2. VAULT SPARKLINE SVG
   ------------------------------------------------------------- */
export const VaultSparkline: React.FC<{
  values: number[];
  color?: string;
  id: string;
  dark?: boolean;
}> = ({ values, color = 'var(--primary)', id, dark = false }) => {
  const safeValues =
    values.length >= 2 && values.some((v) => v !== values[0])
      ? values
      : [14, 24, 19, 34, 28, 42];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const range = max - min || 1;
  const w = 104;
  const h = 44;
  const pad = 4;

  const coords = safeValues.map((v, idx) => ({
    x: pad + (idx / Math.max(1, safeValues.length - 1)) * (w - pad * 2),
    y: h - pad - ((v - min) / range) * (h - pad * 2),
  }));

  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    linePath += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${h} L ${coords[0].x} ${h} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-20 min-[420px]:w-24 sm:w-28 h-10 sm:h-11 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`vault-spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={dark ? 0.34 : 0.24} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#vault-spark-${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="3.2" fill={color} />
    </svg>
  );
};

/* -------------------------------------------------------------
   3. VAULT KPI SPARK CARD (Unified Surface Anchor using Design Tokens)
   ------------------------------------------------------------- */
export interface VaultKpiSparkCardProps {
  id: string;
  label: string;
  value: string | number;
  deltaText: string;
  trend?: 'up' | 'down' | 'neutral';
  icon: React.ReactNode;
  variant?: 'obsidian' | 'light';
  accentHex?: string;
  sparkData?: number[];
  onActionClick?: () => void;
  actionTitle?: string;
  active?: boolean;
}

export const VaultKpiSparkCard: React.FC<VaultKpiSparkCardProps> = ({
  id,
  label,
  value,
  deltaText,
  trend = 'up',
  icon,
  variant = 'light',
  accentHex,
  sparkData = [12, 22, 18, 30, 26, 40],
  onActionClick,
  actionTitle,
  active = false,
}) => {
  const isFeatured = variant === 'obsidian';
  const strokeColor = accentHex || (isFeatured ? 'var(--primary)' : 'var(--accent)');

  return (
    <div
      onClick={onActionClick}
      role={onActionClick ? 'button' : undefined}
      tabIndex={onActionClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onActionClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onActionClick();
        }
      }}
      className={`group rounded-2xl p-4 sm:p-5 border transition-all duration-180 flex flex-col justify-between min-h-[138px] sm:min-h-[148px] relative overflow-hidden bg-[var(--surface)] text-[var(--fg)] shadow-[var(--shadow-card)] ${
        isFeatured
          ? 'border-[var(--primary-soft-border)] ring-1 ring-[var(--primary-soft-border)]'
          : 'border-[var(--border)]'
      } ${onActionClick ? 'cursor-pointer erp-card-hover' : ''} ${
        active ? 'ring-2 ring-[var(--primary)] border-[var(--primary)]' : ''
      }`}
    >
      {isFeatured && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 w-32 h-32 rounded-full bg-[var(--primary-soft)] blur-2xl"
        />
      )}

      <div className="flex items-start justify-between gap-2 relative z-10">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 ${
            isFeatured
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
              : 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-subtle)]'
          }`}
        >
          {icon}
        </div>

        {onActionClick ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onActionClick();
            }}
            title={actionTitle || label}
            aria-label={actionTitle || label}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] hover:border-[var(--primary)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <ArrowUpRight size={13} />
          </button>
        ) : (
          <span
            className="w-7 h-7 rounded-full border border-[var(--border)] text-[var(--fg-subtle)] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <ArrowUpRight size={13} />
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-2 pt-3 relative z-10">
        <div className="min-w-0 flex-1 space-y-1">
          <span className="text-xs font-medium block truncate text-[var(--fg-muted)]">
            {label}
          </span>
          <div className="text-lg min-[420px]:text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight truncate text-[var(--fg)]">
            <AnimatedMetric value={value} />
          </div>
          <div className="flex items-center gap-1 text-[11px] font-medium truncate">
            {trend === 'up' && (
              <ArrowUpRight
                size={12}
                className="text-emerald-600 dark:text-emerald-400 shrink-0"
              />
            )}
            {trend === 'down' && (
              <ArrowDownRight size={12} className="text-rose-500 shrink-0" />
            )}
            <span
              className={`truncate ${
                trend === 'up'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : trend === 'down'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-[var(--fg-muted)]'
              }`}
              title={deltaText}
            >
              {deltaText}
            </span>
          </div>
        </div>

        <VaultSparkline
          id={id}
          values={sparkData}
          color={strokeColor}
          dark={false}
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------
   4. SEMI-CIRCULAR GAUGE ARC + VAULT GAUGE KPI CARD
   ------------------------------------------------------------- */
export const SemiCircularGauge: React.FC<{
  percentage: number;
  centerTop: string;
  centerBottom: string;
  tone?: 'emerald' | 'rose' | 'amber' | 'indigo';
  id: string;
}> = ({ percentage, centerTop, centerBottom, tone = 'emerald', id }) => {
  const clamped = Math.max(0, Math.min(100, percentage));
  const r = 36;
  const cx = 48;
  const cy = 46;
  const halfCircumference = Math.PI * r;
  const dashOffset = halfCircumference * (1 - clamped / 100);

  const gradColors: Record<string, [string, string]> = {
    emerald: ['var(--accent)', 'var(--accent)'],
    amber: ['var(--primary)', 'var(--primary-hover)'],
    rose: ['#FB7185', '#E11D48'],
    indigo: ['var(--secondary)', 'var(--primary)'],
  };
  const [startColor, endColor] = gradColors[tone] || gradColors.emerald;

  return (
    <div className="relative w-20 min-[420px]:w-24 h-12 sm:h-14 shrink-0 flex items-end justify-center">
      <svg viewBox="0 0 96 54" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`gauge-grad-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={startColor} />
            <stop offset="100%" stopColor={endColor} />
          </linearGradient>
        </defs>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={`url(#gauge-grad-${id})`}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={halfCircumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700 ease-out"
        />
        <path
          d={`M ${cx - 26} ${cy} A 26 26 0 0 1 ${cx + 26} ${cy}`}
          fill="none"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="2 3"
          opacity="0.7"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0.5 text-center leading-none">
        <span className="text-[11px] sm:text-xs font-bold font-mono tabular-nums text-[var(--fg)] block">
          <AnimatedMetric value={centerTop} />
        </span>
        <span className="text-[9px] sm:text-[9.5px] font-medium text-[var(--fg-muted)] block mt-0.5">
          {centerBottom}
        </span>
      </div>
    </div>
  );
};

export interface VaultKpiGaugeCardProps {
  id: string;
  label: string;
  value: string | number;
  deltaText: string;
  trend?: 'up' | 'down' | 'neutral';
  icon: React.ReactNode;
  gaugePercent: number;
  gaugeTopLabel: string;
  gaugeBottomLabel: string;
  tone?: 'emerald' | 'rose' | 'amber' | 'indigo';
  onActionClick?: () => void;
  actionTitle?: string;
  active?: boolean;
}

export const VaultKpiGaugeCard: React.FC<VaultKpiGaugeCardProps> = ({
  id,
  label,
  value,
  deltaText,
  trend = 'neutral',
  icon,
  gaugePercent,
  gaugeTopLabel,
  gaugeBottomLabel,
  tone = 'emerald',
  onActionClick,
  actionTitle,
  active = false,
}) => {
  const iconToneMap: Record<string, string> = {
    emerald: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25',
    amber: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-soft-border)]',
    rose: 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/25',
    indigo: 'bg-[var(--secondary-soft)] text-[var(--fg)] border-[var(--border)]',
  };

  return (
    <div
      onClick={onActionClick}
      role={onActionClick ? 'button' : undefined}
      tabIndex={onActionClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onActionClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onActionClick();
        }
      }}
      className={`group rounded-2xl p-4 sm:p-5 bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] shadow-[var(--shadow-card)] transition-all duration-180 flex flex-col justify-between min-h-[138px] sm:min-h-[148px] ${
        onActionClick ? 'cursor-pointer erp-card-hover' : ''
      } ${active ? 'ring-2 ring-[var(--primary)] border-[var(--primary)]' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
            iconToneMap[tone] || iconToneMap.emerald
          }`}
        >
          {icon}
        </div>

        {onActionClick ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onActionClick();
            }}
            title={actionTitle || label}
            aria-label={actionTitle || label}
            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] hover:border-[var(--primary)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <ArrowUpRight size={13} />
          </button>
        ) : (
          <span
            className="w-7 h-7 rounded-full border border-[var(--border)] text-[var(--fg-subtle)] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <ArrowUpRight size={13} />
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-2 pt-3">
        <div className="min-w-0 flex-1 space-y-1">
          <span className="text-xs font-medium text-[var(--fg-muted)] block truncate">
            {label}
          </span>
          <div className="text-lg min-[420px]:text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight text-[var(--fg)] truncate">
            <AnimatedMetric value={value} />
          </div>
          <div className="flex items-center gap-1 text-[11px] font-medium truncate">
            {trend === 'up' && (
              <ArrowUpRight size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            {trend === 'down' && (
              <ArrowDownRight size={12} className="text-rose-500 shrink-0" />
            )}
            <span
              className={`truncate ${
                trend === 'up'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : trend === 'down'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-[var(--fg-muted)]'
              }`}
              title={deltaText}
            >
              {deltaText}
            </span>
          </div>
        </div>

        <SemiCircularGauge
          id={id}
          percentage={gaugePercent}
          centerTop={gaugeTopLabel}
          centerBottom={gaugeBottomLabel}
          tone={tone}
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------
   5. VAULT SPLINE AREA CHART CARD
   ------------------------------------------------------------- */
export interface VaultSplineChartPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export interface VaultSplineChartCardProps {
  title: string;
  subtitle?: string;
  primaryLabel: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  data: VaultSplineChartPoint[];
  valueFormatter?: (val: number) => string;
  onPrevSlice?: () => void;
  onNextSlice?: () => void;
  hasSliceNav?: boolean;
  emptyMessage?: string;
}

export const VaultSplineChartCard: React.FC<VaultSplineChartCardProps> = ({
  title,
  subtitle,
  primaryLabel,
  secondaryLabel,
  primaryColor = 'var(--chart-1)',
  secondaryColor = 'var(--chart-2)',
  data,
  valueFormatter = (v) => v.toLocaleString('pt-BR'),
  onPrevSlice,
  onNextSlice,
  hasSliceNav = false,
  emptyMessage = 'Sem dados suficientes para exibir a curva.',
}) => {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 sm:p-5 shadow-[var(--shadow-card)] flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-4">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-[var(--fg-muted)] truncate mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2.5 sm:gap-3 text-[11px] font-medium text-[var(--fg-secondary)] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: primaryColor }}
            />
            <span>{primaryLabel}</span>
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: secondaryColor }}
              />
              <span>{secondaryLabel}</span>
            </span>
          )}
          {hasSliceNav && (onPrevSlice || onNextSlice) && (
            <div className="flex items-center gap-1 ml-1">
              <button
                type="button"
                onClick={onPrevSlice}
                className="w-8 h-8 sm:w-6 sm:h-6 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] active:scale-95 cursor-pointer"
                title="Anterior"
                aria-label="Fatia anterior"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                onClick={onNextSlice}
                className="w-8 h-8 sm:w-6 sm:h-6 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] active:scale-95 cursor-pointer"
                title="Próximo"
                aria-label="Próxima fatia"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {data.length > 0 ? (
        <div className="h-48 sm:h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="vaultSplinePrimary" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={primaryColor} stopOpacity={0.32} />
                  <stop offset="95%" stopColor={primaryColor} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="vaultSplineSecondary" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={secondaryColor} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={secondaryColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border-subtle)"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--fg-muted)', fontSize: 10.5, fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--fg-subtle)', fontSize: 10 }}
                tickFormatter={(v) => valueFormatter(Number(v))}
                width={52}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  return (
                    <div className="bg-[var(--popover)] text-[var(--popover-foreground)] px-3 py-2 rounded-xl shadow-[var(--shadow-elevated)] border border-[var(--border)] text-xs space-y-1">
                      <p className="font-semibold text-[var(--fg-muted)] text-[10px]">
                        {label}
                      </p>
                      {payload.map((entry, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-3 font-mono tabular-nums"
                        >
                          <span className="text-[11px] text-[var(--fg-secondary)]">
                            {entry.name}:
                          </span>
                          <span className="font-bold text-[var(--fg)]">
                            {valueFormatter(Number(entry.value || 0))}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              {secondaryLabel && (
                <Area
                  type="monotone"
                  dataKey="secondary"
                  name={secondaryLabel}
                  stroke={secondaryColor}
                  strokeWidth={1.75}
                  fill="url(#vaultSplineSecondary)"
                  isAnimationActive={true}
                  animationDuration={650}
                />
              )}
              <Area
                type="monotone"
                dataKey="primary"
                name={primaryLabel}
                stroke={primaryColor}
                strokeWidth={2.5}
                fill="url(#vaultSplinePrimary)"
                activeDot={{ r: 5, fill: primaryColor, stroke: 'var(--surface)', strokeWidth: 2 }}
                isAnimationActive={true}
                animationDuration={750}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-48 sm:h-56 flex items-center justify-center text-xs text-[var(--fg-muted)]">
          {emptyMessage}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------
   6. VAULT RECOMMENDATION / ACTION SUMMARY CARD
   ------------------------------------------------------------- */
export interface VaultRecommendationCardProps {
  title: string;
  description: string;
  metricValue: string;
  metricLabel?: string;
  trendData?: number[];
  primaryLabel: string;
  onPrimaryClick: () => void;
  secondaryLabel?: string;
  onSecondaryClick?: () => void;
}

export const VaultRecommendationCard: React.FC<VaultRecommendationCardProps> = ({
  title,
  description,
  metricValue,
  metricLabel,
  trendData = [15, 21, 20, 29, 34, 43],
  primaryLabel,
  onPrimaryClick,
  secondaryLabel,
  onSecondaryClick,
}) => {
  const safeTrend =
    trendData.length >= 2 ? trendData : [12, 18, 22, 28, 35, 42];
  const min = Math.min(...safeTrend);
  const max = Math.max(...safeTrend);
  const range = max - min || 1;
  const w = 220;
  const h = 76;
  const pad = 6;

  const coords = safeTrend.map((v, i) => ({
    x: pad + (i / Math.max(1, safeTrend.length - 1)) * (w - pad * 2),
    y: h - pad - ((v - min) / range) * (h - pad * 2),
  }));

  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    linePath += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${h} L ${coords[0].x} ${h} Z`;

  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 sm:p-5 shadow-[var(--shadow-card)] flex flex-col justify-between gap-4 h-full">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
            {title}
          </h3>
          {metricLabel && (
            <span className="text-[11px] font-mono font-semibold text-[var(--fg-muted)]">
              {metricLabel}
            </span>
          )}
        </div>

        <div className="bg-[var(--surface-subtle)] border border-[var(--border-subtle)] rounded-xl p-2.5">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-18 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="vaultRecGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.32} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#vaultRecGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <p className="text-xs text-[var(--fg-muted)] leading-relaxed">{description}</p>
        <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--fg)]">
          <AnimatedMetric value={metricValue} />
        </div>
      </div>

      <div className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onPrimaryClick}
          className="flex-1 px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shadow-xs active:scale-[0.98]"
        >
          {primaryLabel}
        </button>
        {secondaryLabel && onSecondaryClick && (
          <button
            type="button"
            onClick={onSecondaryClick}
            className="flex-1 px-3.5 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--fg)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  );
};
