import React, { useState } from 'react';
import {
  Compass,
  Sparkles,
  Crown,
  Gem,
  Shield,
  Layers,
  Feather,
  Award,
  Sun,
  Heart,
} from 'lucide-react';
import type { BrandIconKey } from '../../utils/theme';

export function renderBrandIcon(
  iconKey?: BrandIconKey | string,
  size = 18,
  className = ''
): React.ReactNode {
  switch (iconKey) {
    case 'sparkles':
      return <Sparkles size={size} className={className} />;
    case 'crown':
      return <Crown size={size} className={className} />;
    case 'gem':
      return <Gem size={size} className={className} />;
    case 'shield':
      return <Shield size={size} className={className} />;
    case 'layers':
      return <Layers size={size} className={className} />;
    case 'feather':
      return <Feather size={size} className={className} />;
    case 'award':
      return <Award size={size} className={className} />;
    case 'sun':
      return <Sun size={size} className={className} />;
    case 'heart':
      return <Heart size={size} className={className} />;
    case 'compass':
    default:
      return <Compass size={size} className={className} />;
  }
}

export interface BrandMarkProps {
  logo?: string;
  brandIcon?: BrandIconKey | string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'solid' | 'soft' | 'outline';
  className?: string;
}

const sizeMap = {
  xs: { box: 'w-7 h-7 rounded-lg', icon: 14, emoji: 'text-sm' },
  sm: { box: 'w-9 h-9 rounded-xl', icon: 17, emoji: 'text-base' },
  md: { box: 'w-10 h-10 rounded-xl', icon: 20, emoji: 'text-lg' },
  lg: { box: 'w-12 h-12 rounded-2xl', icon: 24, emoji: 'text-xl' },
};

const variantMap = {
  solid:
    'bg-[var(--primary)] text-[var(--primary-foreground)] border border-[var(--primary)] shadow-xs',
  soft:
    'bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)]',
  outline:
    'bg-[var(--surface)] text-[var(--primary)] border border-[var(--border)] shadow-2xs',
};

export const BrandMark: React.FC<BrandMarkProps> = ({
  logo,
  brandIcon = 'compass',
  name = 'ERP',
  size = 'sm',
  variant = 'solid',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const dims = sizeMap[size] || sizeMap.sm;
  const trimmedLogo = (logo || '').trim();
  const isImageUrl =
    trimmedLogo.startsWith('http://') ||
    trimmedLogo.startsWith('https://') ||
    trimmedLogo.startsWith('data:image/') ||
    trimmedLogo.startsWith('/');

  return (
    <div
      className={`${dims.box} ${variantMap[variant] || variantMap.solid} flex items-center justify-center shrink-0 overflow-hidden select-none transition-colors ${className}`}
      aria-label={name}
    >
      {isImageUrl && !imgError ? (
        <img
          src={trimmedLogo}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      ) : trimmedLogo && !isImageUrl ? (
        <span className={`${dims.emoji} leading-none`}>{trimmedLogo}</span>
      ) : (
        renderBrandIcon(brandIcon, dims.icon)
      )}
    </div>
  );
};
