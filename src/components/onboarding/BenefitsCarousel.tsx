import React, { useEffect, useRef, useState } from 'react';
import { CloudOff, Lock, Save, ShieldCheck } from '../ui/brandIcons';
import { Trans, useTranslation } from 'react-i18next';

const BENEFIT_KEYS = ['offline', 'private', 'free', 'autosave'] as const;
const BENEFIT_ICONS = {
  offline: CloudOff,
  private: Lock,
  free: ShieldCheck,
  autosave: Save,
} as const;

/** One pastel tone per block: differentiation without borders. */
const BENEFIT_TONES = {
  offline: 'blue',
  private: 'sand',
  free: 'sage',
  autosave: 'rose',
} as const;

const AUTO_ADVANCE_MS = 6500;

/**
 * One benefit at a time: the title carries the hierarchy (`text-xl`), the
 * description stays as-is. Each block has its own pastel tone, no borders,
 * and the swap is a 300ms ease-in-out fade/slide.
 */
export const BenefitsCarousel: React.FC = () => {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | null>(null);

  const total = BENEFIT_KEYS.length;
  const current = BENEFIT_KEYS[index];
  const Icon = BENEFIT_ICONS[current];

  useEffect(() => {
    if (paused) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    timerRef.current = window.setInterval(() => {
      setIndex((value) => (value + 1) % total);
    }, AUTO_ADVANCE_MS);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [paused, total]);

  const goTo = (next: number) => {
    setIndex((next + total) % total);
    setPaused(true);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('landing.benefits.label')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="-mx-4 mt-8 sm:mx-0 sm:mt-10"
    >
      <div
        aria-live="polite"
        data-tone={BENEFIT_TONES[current]}
        className="mp-tone relative flex min-h-[7.5rem] items-start px-4 pt-4 pb-10 sm:min-h-[7rem] sm:rounded-md sm:p-4 sm:pb-10"
      >
        <div key={current} className="benefit-slide flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded bg-surface text-accent-ink">
            <Icon className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold leading-snug text-ink">
              {t(`landing.benefits.${current}.title`)}
            </p>
            <p className="mt-1 text-base leading-relaxed text-ink-soft">
              {current === 'free' ? (
                <Trans
                  i18nKey="landing.benefits.free.body"
                  components={{ bold: <strong className="font-semibold text-ink" /> }}
                />
              ) : (
                t(`landing.benefits.${current}.body`)
              )}
            </p>
          </div>
        </div>

        {/* Dots live inside the block's padding, centered */}
        <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
          {BENEFIT_KEYS.map((key, dotIndex) => (
            <button
              key={key}
              type="button"
              aria-current={dotIndex === index}
              aria-label={t('landing.benefits.goTo', { index: dotIndex + 1, total })}
              onClick={() => goTo(dotIndex)}
              className={`h-2 w-6 rounded-full transition-colors duration-300 ease-in-out ${
                dotIndex === index ? 'bg-accent' : 'bg-hairline hover:bg-ink-muted'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};

export default BenefitsCarousel;
