import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';

/* -------------------------------------------------------------------------
   1. AnimatedMetricText: Smoothly interpolates numeric/currency/percentage
      displays without breaking Intl.NumberFormat pt-BR precision at rest.
   ------------------------------------------------------------------------- */
interface ParsedMetric {
  prefix: string;
  target: number;
  decimals: number;
  decimalSeparator: ',' | '.';
  thousandsSeparator: '.' | ',' | '';
  suffix: string;
}

function parseFormattedMetric(raw: string): ParsedMetric | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([^\d\-+]*)([-+]?[\d.,]+)(.*)$/);
  if (!match) return null;

  const [, prefix, numToken, suffix] = match;
  // Detect pt-BR style "1.234,56" vs standard "1234.56"
  let decimalSeparator: ',' | '.' = ',';
  let thousandsSeparator: '.' | ',' | '' = '';
  let normalized = numToken;

  if (numToken.includes(',') && numToken.includes('.')) {
    // e.g. 1.250,40
    if (numToken.lastIndexOf(',') > numToken.lastIndexOf('.')) {
      decimalSeparator = ',';
      thousandsSeparator = '.';
      normalized = numToken.replace(/\./g, '').replace(',', '.');
    } else {
      decimalSeparator = '.';
      thousandsSeparator = ',';
      normalized = numToken.replace(/,/g, '');
    }
  } else if (numToken.includes(',')) {
    decimalSeparator = ',';
    normalized = numToken.replace(',', '.');
  } else if (numToken.includes('.')) {
    // Could be thousands like 1.250 or decimal like 2.5
    const parts = numToken.split('.');
    if (parts.length === 2 && parts[1].length === 3 && !prefix.includes('R$')) {
      thousandsSeparator = '.';
      decimalSeparator = ',';
      normalized = numToken.replace(/\./g, '');
    } else {
      decimalSeparator = '.';
    }
  }

  const target = Number(normalized);
  if (!Number.isFinite(target)) return null;

  const dotIdx = normalized.indexOf('.');
  const decimals = dotIdx >= 0 ? normalized.length - dotIdx - 1 : 0;

  return {
    prefix,
    target,
    decimals,
    decimalSeparator,
    thousandsSeparator,
    suffix,
  };
}

function formatInterpolatedMetric(val: number, parsed: ParsedMetric): string {
  const fixed = Math.abs(val).toFixed(parsed.decimals);
  const [intPart, decPart] = fixed.split('.');
  const sign = val < 0 ? '-' : '';
  const withThousands = parsed.thousandsSeparator
    ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, parsed.thousandsSeparator)
    : intPart;
  const numberStr =
    parsed.decimals > 0
      ? `${sign}${withThousands}${parsed.decimalSeparator}${decPart}`
      : `${sign}${withThousands}`;

  return `${parsed.prefix}${numberStr}${parsed.suffix}`;
}

export interface AnimatedMetricProps {
  value: string | number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
  className?: string;
}

export const AnimatedMetric: React.FC<AnimatedMetricProps> = ({
  value,
  prefix,
  suffix,
  decimals,
  durationMs = 520,
  className,
}) => {
  const prefersReduced = useReducedMotion();
  const hasExplicitFormat =
    typeof value === 'number' &&
    (prefix !== undefined || suffix !== undefined || decimals !== undefined);

  const rawStr = React.useMemo(() => {
    if (typeof value === 'string') return value;
    if (hasExplicitFormat) {
      const dec = decimals ?? 0;
      const formatted = new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: dec,
        maximumFractionDigits: dec,
      }).format(value);
      return `${prefix ?? ''}${formatted}${suffix ?? ''}`;
    }
    return String(value);
  }, [value, hasExplicitFormat, prefix, suffix, decimals]);

  const [display, setDisplay] = useState<string>(rawStr);
  const prevTargetRef = useRef<number | null>(null);

  useEffect(() => {
    const parsed: ParsedMetric | null =
      typeof value === 'number' && hasExplicitFormat
        ? {
            prefix: prefix ?? '',
            target: value,
            decimals: decimals ?? 0,
            decimalSeparator: ',',
            thousandsSeparator: '.',
            suffix: suffix ?? '',
          }
        : parseFormattedMetric(rawStr);

    if (!parsed || prefersReduced) {
      setDisplay(rawStr);
      return;
    }

    const startVal =
      prevTargetRef.current !== null ? prevTargetRef.current : Math.max(0, parsed.target * 0.45);
    prevTargetRef.current = parsed.target;

    if (Math.abs(parsed.target - startVal) < 0.0001) {
      setDisplay(rawStr);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (parsed.target - startVal) * eased;

      if (progress >= 1) {
        setDisplay(rawStr);
      } else {
        setDisplay(formatInterpolatedMetric(current, parsed));
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, rawStr, hasExplicitFormat, prefix, suffix, decimals, durationMs, prefersReduced]);

  return <span className={className}>{display}</span>;
};

/* -------------------------------------------------------------------------
   2. MotionReveal: Lightweight, scroll-aware reveal respecting reduced motion
   ------------------------------------------------------------------------- */
export interface MotionRevealProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children?: React.ReactNode;
  delay?: number;
  yOffset?: number;
  inView?: boolean;
}

export const MotionReveal: React.FC<MotionRevealProps> = ({
  children,
  delay = 0,
  yOffset = 10,
  inView = false,
  className = '',
  ...props
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  if (inView) {
    return (
      <motion.div
        initial={{ opacity: 0, y: yOffset }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{
          duration: 0.34,
          delay,
          ease: [0.16, 1, 0.3, 1],
        }}
        className={className}
        {...props}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.3,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

/* -------------------------------------------------------------------------
   3. StaggerContainer & StaggerItem: Crisp progressive entrance for grids
   ------------------------------------------------------------------------- */
export interface StaggerMotionProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children?: React.ReactNode;
}

export const StaggerContainer: React.FC<StaggerMotionProps> = ({
  children,
  className = '',
  ...props
}) => {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: {
          transition: {
            staggerChildren: 0.045,
          },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<StaggerMotionProps> = ({
  children,
  className = '',
  ...props
}) => {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: {
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.28,
            ease: [0.16, 1, 0.3, 1],
          },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
};
