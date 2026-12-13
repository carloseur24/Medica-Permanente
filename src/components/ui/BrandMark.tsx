import React from 'react';
import { useTranslation } from 'react-i18next';
import { useResolvedTheme } from '../../lib/theme';

/**
 * The brand is artwork, never typed text.
 *
 * Every place the product names itself in the UI renders one of the vector
 * masters from `public/brand/` (brand pack `01-vectors-svg`). There is no
 * "Medica Permanente" string rendered as a heading, a header lock-up or a chip
 * anywhere: the wordmark exists only inside these files.
 *
 * `isotipo`  → symbol only (favicon, tight spots, splash)
 * `wordmark` → letters only (very wide, low-height slots)
 * `horizontal` / `stacked` → canonical isologo lock-ups
 *
 * Tones: `color` on light, `negativo` on petrol, `monocromo` for one-ink print.
 * `color` is the *light-surface* master, so it resolves to `negativo` on its own
 * when the app is in dark mode — the cobalt M would otherwise sit invisible on
 * a petrol page, which is exactly what the negative master exists to prevent.
 */

export type BrandMarkVariant = 'stacked' | 'horizontal' | 'wordmark' | 'isotipo';
export type BrandMarkTone = 'color' | 'negativo' | 'monocromo';

const ART: Record<BrandMarkVariant, Partial<Record<BrandMarkTone, string>>> = {
  stacked: {
    color: '/brand/mp-isologo-stacked-color.svg',
    negativo: '/brand/mp-isologo-stacked-negativo.svg',
  },
  horizontal: {
    color: '/brand/mp-isologo-horizontal-color.svg',
    negativo: '/brand/mp-isologo-horizontal-negativo.svg',
  },
  wordmark: {
    color: '/brand/mp-wordmark-color.svg',
    negativo: '/brand/mp-wordmark-negativo.svg',
  },
  isotipo: {
    color: '/brand/mp-isotipo-color.svg',
    negativo: '/brand/mp-isotipo-negativo.svg',
    monocromo: '/brand/mp-isotipo-monocromo-blanco.svg',
  },
};

interface BrandMarkProps {
  variant?: BrandMarkVariant;
  tone?: BrandMarkTone;
  className?: string;
  /**
   * Decorative marks sit next to real copy (splashes, watermarks). They are
   * hidden from assistive tech instead of announcing the name twice.
   */
  decorative?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  variant = 'horizontal',
  tone = 'color',
  className,
  decorative = false,
}) => {
  const { t } = useTranslation();
  const theme = useResolvedTheme();
  // `color` is the light-surface master; on dark it hands over to `negativo`.
  const resolvedTone: BrandMarkTone =
    tone === 'color' && theme === 'dark' ? 'negativo' : tone;
  const src =
    ART[variant][resolvedTone] ?? ART[variant].color ?? ART.horizontal.color;

  return (
    <img
      src={src}
      alt={decorative ? '' : t('app.name')}
      aria-hidden={decorative || undefined}
      draggable={false}
      className={className}
    />
  );
};

export default BrandMark;
