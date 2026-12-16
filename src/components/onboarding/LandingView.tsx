import React from 'react';
import { ArrowRight } from '../ui/brandIcons';
import { LayoutActions } from '../layout/AppLayout';
import { useTranslation } from 'react-i18next';
import { BenefitsCarousel } from './BenefitsCarousel';

interface LandingViewProps {
  onStart: () => void;
  onOpenExisting: () => void;
  hasAccount: boolean;
}

const BEFORE_KEYS = ['before1', 'before2', 'before3', 'before4'] as const;
const AFTER_KEYS = ['after1', 'after2', 'after3'] as const;
const AUDIENCE_KEYS = ['audience1', 'audience2', 'audience3'] as const;
const FREE_KEYS = ['free1', 'free2', 'free3'] as const;
const PAID_KEYS = ['paid1', 'paid2', 'paid3'] as const;

export const LandingView: React.FC<LandingViewProps> = ({ onStart, onOpenExisting, hasAccount }) => {
  const { t } = useTranslation();

  return (
    <div className="page-fill flex justify-center bg-hope">
      <div className="flex w-full max-w-shell flex-col">
        {/* Everything except the blue block lives inside the page padding */}
        <div className="p-4 sm:p-6">
          <LayoutActions>
            {hasAccount && (
              <button type="button" onClick={onOpenExisting} className="btn btn-secondary btn-inline px-3 text-sm">
                {t('landing.openExisting')}
              </button>
            )}
          </LayoutActions>

          <main className="pt-2 sm:pt-6">
            <p className="eyebrow">{t('landing.eyebrow')}</p>

            <h1 className="mt-3 max-w-[24ch] text-3xl font-bold leading-tight tracking-tight text-ink sm:text-4xl">
              {t('landing.title')}
            </h1>

            <div className="mt-4 max-w-reading space-y-3 text-base text-ink-soft">
              <p>{t('landing.lead1')}</p>
              <p>{t('landing.lead2')}</p>
            </div>

            <div className="mt-6">
              <button type="button" onClick={onStart} className="btn btn-primary w-full px-5 py-3 text-base sm:w-auto">
                {t('landing.start')} <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* One benefit at a time, deliberately quieter than the CTA */}
            <BenefitsCarousel />

            {/* Old way vs this way */}
            <section className="mt-10 border-t border-line pt-6">
              <h2 className="max-w-[42ch] text-lg font-bold tracking-tight text-ink sm:text-xl">
                {t('landing.oldNew.title')}
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-semibold text-danger">{t('landing.oldNew.beforeLabel')}</p>
                  <ul className="mt-2 space-y-2 text-base text-ink-soft">
                    {BEFORE_KEYS.map((key) => (
                      <li key={key} className="flex items-start gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                        <span>{t(`landing.oldNew.${key}`)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-sm font-semibold text-accent-ink">{t('landing.oldNew.afterLabel')}</p>
                  <ol className="mt-2 space-y-2 text-base text-ink-soft">
                    {AFTER_KEYS.map((key, index) => (
                      <li key={key} className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink">
                          {index + 1}
                        </span>
                        <span>{t(`landing.oldNew.${key}`)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </section>
            {/* Who it is for: its own block, separate from the free/paid explanation. */}
            <section
              aria-labelledby="landing-audience-title"
              className="mt-10 border-t border-line pt-6"
            >
              <h2
                id="landing-audience-title"
                className="max-w-[42ch] text-lg font-bold tracking-tight text-ink sm:text-xl"
              >
                {t('landing.pro.audienceTitle')}
              </h2>
              <ul className="mt-4 max-w-reading space-y-2 text-base text-ink-soft">
                {AUDIENCE_KEYS.map((key) => (
                  <li key={key} className="flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                    <span>{t(`landing.pro.${key}`)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </main>
        </div>

        {/*
          Why it is free: on phones the brand petrol runs edge to edge (sides
          and bottom, bypassing the page padding); from sm: it becomes a card.
        */}
        <div className="p-0 sm:p-6 sm:pt-0">
          <section className="bg-mp-petrol px-4 py-8 text-white sm:rounded-md sm:px-6">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">{t('landing.pro.title')}</h2>
            <p className="mt-2 max-w-reading text-base leading-relaxed text-white/90">
              {t('landing.pro.body')}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                  {t('landing.pro.freeTitle')}
                </h3>
                <ul className="mt-2 space-y-1.5 text-base text-white/90">
                  {FREE_KEYS.map((key) => (
                    <li key={key} className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-white/70" />
                      <span>{t(`landing.pro.${key}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                  {t('landing.pro.paidTitle')}
                </h3>
                <ul className="mt-2 space-y-1.5 text-base text-white/90">
                  {PAID_KEYS.map((key) => (
                    <li key={key} className="flex items-start gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-white/70" />
                      <span>{t(`landing.pro.${key}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="mt-4 text-base leading-relaxed text-white/80">{t('landing.pro.note')}</p>
          </section>
        </div>

        {/*
          The legal documents are public: they must be reachable without an
          account, so the footer is part of the landing, not of the vault.
        */}
      </div>
    </div>
  );
};

export default LandingView;
