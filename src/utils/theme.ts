// Centralized Global Design System Theme & Color Token Engine

export type BrandIconKey =
  | 'compass'
  | 'sparkles'
  | 'crown'
  | 'gem'
  | 'shield'
  | 'layers'
  | 'feather'
  | 'award'
  | 'sun'
  | 'heart';

export interface BrandIconOption {
  id: BrandIconKey;
  label: string;
}

export const BRAND_ICON_OPTIONS: BrandIconOption[] = [
  { id: 'compass', label: 'Bússola' },
  { id: 'sparkles', label: 'Estrelas' },
  { id: 'crown', label: 'Coroa' },
  { id: 'gem', label: 'Gema' },
  { id: 'shield', label: 'Escudo' },
  { id: 'layers', label: 'Camadas' },
  { id: 'feather', label: 'Pena' },
  { id: 'award', label: 'Medalha' },
  { id: 'sun', label: 'Sol' },
  { id: 'heart', label: 'Coração' },
];

export interface BrandThemePreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const BRAND_THEME_PRESETS: BrandThemePreset[] = [
  {
    id: 'ouro-ardosia',
    name: 'Ouro Sacro & Ardósia',
    description: 'Identidade clássica artesanal com contraste executivo',
    primaryColor: '#B8862A',
    secondaryColor: '#1E293B',
    accentColor: '#059669',
  },
  {
    id: 'esmeralda-imperial',
    name: 'Esmeralda Imperial',
    description: 'Verde mineral sofisticado com detalhes em âmbar',
    primaryColor: '#059669',
    secondaryColor: '#0F172A',
    accentColor: '#D97706',
  },
  {
    id: 'safira-executiva',
    name: 'Safira Executiva',
    description: 'Azul institucional limpo e tecnológico',
    primaryColor: '#2563EB',
    secondaryColor: '#1E293B',
    accentColor: '#0891B2',
  },
  {
    id: 'terracota-artesanal',
    name: 'Terracota & Sálvia',
    description: 'Tons terrosos de ateliê com equilíbrio botânico',
    primaryColor: '#C2410C',
    secondaryColor: '#292524',
    accentColor: '#0D9488',
  },
  {
    id: 'ametista-indigo',
    name: 'Ametista Litúrgica',
    description: 'Violeta profundo para marcas autorais',
    primaryColor: '#7C3AED',
    secondaryColor: '#1E1B4B',
    accentColor: '#0EA5E9',
  },
  {
    id: 'bordo-classico',
    name: 'Bordô & Dourado',
    description: 'Carmim refinado com realce quente',
    primaryColor: '#9F1239',
    secondaryColor: '#1C1917',
    accentColor: '#D97706',
  },
  {
    id: 'grafite-minimal',
    name: 'Grafite Minimalista',
    description: 'Monocromático contemporâneo de alta legibilidade',
    primaryColor: '#334155',
    secondaryColor: '#0F172A',
    accentColor: '#0284C7',
  },
];

export const DEFAULT_BRAND_COLORS = {
  primaryColor: '#B8862A',
  secondaryColor: '#1E293B',
  accentColor: '#059669',
};

export function normalizeHex(hex: string | undefined | null, fallback = '#B8862A'): string {
  if (!hex) return fallback;
  let clean = hex.trim();
  if (!clean.startsWith('#')) clean = `#${clean}`;
  if (/^#[0-9A-F]{3}$/i.test(clean)) {
    const r = clean[1];
    const g = clean[2];
    const b = clean[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9A-F]{6}$/i.test(clean)) {
    return clean.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!hex) return null;
  let cleanHex = hex.replace('#', '').trim();
  if (cleanHex.length === 3) {
    cleanHex = cleanHex
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (cleanHex.length !== 6) return null;
  const num = parseInt(cleanHex, 16);
  if (isNaN(num)) return null;
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(hexA: string, hexB: string, weightA = 0.5): string {
  const a = hexToRgb(normalizeHex(hexA));
  const b = hexToRgb(normalizeHex(hexB));
  if (!a || !b) return hexA;
  const w = Math.max(0, Math.min(1, weightA));
  return rgbToHex(
    a.r * w + b.r * (1 - w),
    a.g * w + b.g * (1 - w),
    a.b * w + b.b * (1 - w)
  );
}

export function adjustColorBrightness(hex: string, percent: number): string {
  const rgb = hexToRgb(normalizeHex(hex));
  if (!rgb) return hex;
  if (percent >= 0) {
    return mixHex('#FFFFFF', hex, Math.min(1, percent / 100));
  }
  return mixHex('#000000', hex, Math.min(1, Math.abs(percent) / 100));
}

export function getContrastTextColor(hex: string): '#FFFFFF' | '#0F172A' {
  const rgb = hexToRgb(normalizeHex(hex));
  if (!rgb) return '#FFFFFF';
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
  return luminance > 0.42 ? '#0F172A' : '#FFFFFF';
}

export function applyThemeMode(theme: 'light' | 'dark' = 'light') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = theme === 'dark';
  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.style.colorScheme = isDark ? 'dark' : 'light';

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', isDark ? '#0B0F14' : '#F7F6F2');
  }
}

export interface ThemeColorConfig {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
}

export function applyThemeColors(input: string | ThemeColorConfig) {
  if (typeof document === 'undefined') return;

  const config: ThemeColorConfig =
    typeof input === 'string' ? { primaryColor: input } : input || {};

  const primary = normalizeHex(config.primaryColor, DEFAULT_BRAND_COLORS.primaryColor);
  const secondary = normalizeHex(config.secondaryColor, DEFAULT_BRAND_COLORS.secondaryColor);
  const accent = normalizeHex(config.accentColor, DEFAULT_BRAND_COLORS.accentColor);

  const pRgb = hexToRgb(primary) || { r: 184, g: 134, b: 42 };
  const sRgb = hexToRgb(secondary) || { r: 30, g: 41, b: 59 };
  const aRgb = hexToRgb(accent) || { r: 5, g: 150, b: 105 };

  const primaryHover = adjustColorBrightness(primary, -14);
  const primaryLight = adjustColorBrightness(primary, 24);
  const primaryDark = adjustColorBrightness(primary, -28);
  const primaryFg = getContrastTextColor(primary);

  const secondaryHover = adjustColorBrightness(secondary, -12);
  const secondaryFg = getContrastTextColor(secondary);

  const accentHover = adjustColorBrightness(accent, -14);
  const accentFg = getContrastTextColor(accent);

  const chart4 = mixHex(primary, accent, 0.5);
  const chart5 = mixHex(secondary, primary, 0.4);

  const root = document.documentElement;

  root.style.setProperty('--primary', primary);
  root.style.setProperty('--primary-hover', primaryHover);
  root.style.setProperty('--primary-foreground', primaryFg);
  root.style.setProperty('--primary-rgb', `${pRgb.r}, ${pRgb.g}, ${pRgb.b}`);
  root.style.setProperty('--primary-soft', `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.12)`);
  root.style.setProperty('--primary-soft-border', `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.28)`);

  root.style.setProperty('--secondary', secondary);
  root.style.setProperty('--secondary-hover', secondaryHover);
  root.style.setProperty('--secondary-foreground', secondaryFg);
  root.style.setProperty('--secondary-rgb', `${sRgb.r}, ${sRgb.g}, ${sRgb.b}`);
  root.style.setProperty('--secondary-soft', `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, 0.12)`);

  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-hover', accentHover);
  root.style.setProperty('--accent-foreground', accentFg);
  root.style.setProperty('--accent-rgb', `${aRgb.r}, ${aRgb.g}, ${aRgb.b}`);
  root.style.setProperty('--accent-soft', `rgba(${aRgb.r}, ${aRgb.g}, ${aRgb.b}, 0.12)`);

  root.style.setProperty('--ring', `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.38)`);
  root.style.setProperty('--focus-ring', `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.25)`);

  root.style.setProperty('--chart-1', primary);
  root.style.setProperty('--chart-2', accent);
  root.style.setProperty('--chart-3', secondary);
  root.style.setProperty('--chart-4', chart4);
  root.style.setProperty('--chart-5', chart5);

  // Backwards-compatible aliases
  root.style.setProperty('--primary-color', primary);
  root.style.setProperty('--primary-color-hover', primaryHover);
  root.style.setProperty('--primary-color-light', `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.12)`);
  root.style.setProperty('--color-gold-300', adjustColorBrightness(primary, 35));
  root.style.setProperty('--color-gold-400', primaryLight);
  root.style.setProperty('--color-gold-500', primary);
  root.style.setProperty('--color-gold-600', primaryHover);
  root.style.setProperty('--color-gold-700', primaryDark);
  root.style.setProperty('--gold-400', primaryLight);
  root.style.setProperty('--gold-500', primary);
  root.style.setProperty('--gold-600', primaryHover);
  root.style.setProperty('--gold-700', primaryDark);
  root.style.setProperty('--gold-gradient', `linear-gradient(135deg, ${primaryLight} 0%, ${primaryHover} 100%)`);

  let styleEl = document.getElementById('dynamic-theme-style') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'dynamic-theme-style';
    const target = document.head || document.getElementsByTagName('head')[0] || document.documentElement;
    if (target) target.appendChild(styleEl);
  }

  styleEl.textContent = `
    .btn-primary, .bg-gold-gradient {
      background: ${primary};
      color: ${primaryFg};
    }
    .btn-primary:hover {
      background: ${primaryHover};
    }
    .text-gold-gradient {
      color: ${primary};
    }
    input[type="range"],
    input[type="checkbox"],
    input[type="radio"] {
      accent-color: ${primary};
    }
  `;
}

export function getChartPalette(config?: ThemeColorConfig) {
  let primary = normalizeHex(config?.primaryColor, DEFAULT_BRAND_COLORS.primaryColor);
  let secondary = normalizeHex(config?.secondaryColor, DEFAULT_BRAND_COLORS.secondaryColor);
  let accent = normalizeHex(config?.accentColor, DEFAULT_BRAND_COLORS.accentColor);

  if (typeof window !== 'undefined' && (!config?.primaryColor || !config?.secondaryColor || !config?.accentColor)) {
    const cs = getComputedStyle(document.documentElement);
    if (!config?.primaryColor) {
      primary = normalizeHex(cs.getPropertyValue('--primary'), primary);
    }
    if (!config?.secondaryColor) {
      secondary = normalizeHex(cs.getPropertyValue('--secondary'), secondary);
    }
    if (!config?.accentColor) {
      accent = normalizeHex(cs.getPropertyValue('--accent'), accent);
    }
  }

  const chart4 = mixHex(primary, accent, 0.5);
  const chart5 = mixHex(secondary, primary, 0.4);

  return {
    primary,
    secondary,
    accent,
    chart4,
    chart5,
    series: [primary, accent, secondary, chart4, chart5],
  };
}

export function getPdfThemeColors(
  primaryColorHex?: string,
  secondaryColorHex?: string,
  accentColorHex?: string
) {
  const primaryHex = normalizeHex(primaryColorHex, DEFAULT_BRAND_COLORS.primaryColor);
  const secondaryHex = normalizeHex(secondaryColorHex, DEFAULT_BRAND_COLORS.secondaryColor);
  const accentHex = normalizeHex(accentColorHex, DEFAULT_BRAND_COLORS.accentColor);

  const p = hexToRgb(primaryHex) || { r: 184, g: 134, b: 42 };
  const s = hexToRgb(secondaryHex) || { r: 30, g: 41, b: 59 };
  const a = hexToRgb(accentHex) || { r: 5, g: 150, b: 105 };

  const primaryRgb: [number, number, number] = [p.r, p.g, p.b];
  const secondaryRgb: [number, number, number] = [s.r, s.g, s.b];
  const accentRgb: [number, number, number] = [a.r, a.g, a.b];

  const darkRgb: [number, number, number] = [s.r, s.g, s.b];

  const lightRgb: [number, number, number] = [
    Math.min(255, Math.round(255 - (255 - p.r) * 0.12)),
    Math.min(255, Math.round(255 - (255 - p.g) * 0.12)),
    Math.min(255, Math.round(255 - (255 - p.b) * 0.12)),
  ];

  const softAccentRgb: [number, number, number] = [
    Math.min(255, Math.round(255 - (255 - a.r) * 0.12)),
    Math.min(255, Math.round(255 - (255 - a.g) * 0.12)),
    Math.min(255, Math.round(255 - (255 - a.b) * 0.12)),
  ];

  const titleRgb: [number, number, number] = [
    Math.max(0, Math.round(p.r * 0.78)),
    Math.max(0, Math.round(p.g * 0.78)),
    Math.max(0, Math.round(p.b * 0.78)),
  ];

  return {
    hex: primaryHex,
    secondaryHex,
    accentHex,
    primaryRgb,
    secondaryRgb,
    accentRgb,
    darkRgb,
    lightRgb,
    softAccentRgb,
    titleRgb,
  };
}
