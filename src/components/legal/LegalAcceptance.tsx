import React from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, ShieldCheck } from '../ui/brandIcons';
import { LEGAL_DOCUMENTS } from '../../legal/legalDocuments';

/**
 * The consent door. It is mounted above the vault — before the landing, the
 * onboarding wizard and the lock screen — so no doctor reaches the app without
 * accepting the current published documents, whether or not a vault exists yet.
 *
 * It owns no routing and no storage: the parent decides what "accepted" means
 * and where the doctor goes next. The two documents stay public links so the
 * text can always be read first, in a new tab, with or without a vault.
 *
 * Chrome (brand, header, footer) belongs to `AppLayout`; this screen only draws
 * its own card, inside the shell's page padding.
 */

interface LegalAcceptanceProps {
  onAccepted: () => void;
  /** Rendered inside the onboarding dialog instead of as its own page. */
  embedded?: boolean;
}

export const LegalAcceptance: React.FC<LegalAcceptanceProps> = ({
  onAccepted,
  embedded = false,
}) => {
  const { t } = useTranslation();

  return (
    <div className={embedded ? '' : 'bg-canvas'}>
      <div className={embedded ? '' : 'mx-auto w-full max-w-reading p-4 sm:p-6'}>
        <section aria-labelledby="legal-acceptance-title" className={embedded ? 'space-y-0' : 'surface'}>
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-hairline bg-accent-soft text-accent-ink">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h1 id="legal-acceptance-title" className="text-xl font-bold text-ink">
                {t('legal.accept.title')}
              </h1>
              <p className="mt-3 text-base text-ink-soft">{t('legal.accept.lead')}</p>
            </div>
          </div>

          {/*
            Both documents open in a new tab: nobody has to accept a text they
            were not allowed to read first, and this screen survives the trip.
          */}
          <nav aria-label={t('legal.accept.linksLabel')} className="mt-7">
            <ul className="divide-y divide-hairline overflow-hidden rounded border border-hairline">
              <li>
                <a
                  href={LEGAL_DOCUMENTS.privacidad.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 px-3 py-4 text-base font-semibold text-accent-ink hover:bg-subtle"
                >
                  {t('legal.accept.privacy')}
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={LEGAL_DOCUMENTS.terminos.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 px-3 py-4 text-base font-semibold text-accent-ink hover:bg-subtle"
                >
                  {t('legal.accept.terms')}
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </nav>

          <p className="mt-7 border-t border-hairline pt-4 text-base text-ink-soft">
            {t('legal.accept.statement')}
          </p>

          {/* The acceptance is this press and nothing else: no pre-ticked box, no scroll heuristic. */}
          <button type="button" onClick={onAccepted} className="btn btn-primary mt-7 w-full py-3">
            {t('legal.accept.button')}
          </button>

          <p className="mt-5 text-center text-base text-ink-muted">{t('legal.accept.laterNote')}</p>
        </section>
      </div>
    </div>
  );
};

export default LegalAcceptance;
