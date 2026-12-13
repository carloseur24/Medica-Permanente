import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from '../ui/brandIcons';
import { LayoutActions } from '../layout/AppLayout';

/**
 * Public chrome for the two legal documents.
 *
 * The header belongs to `AppLayout`: the mark sits in the top-left corner of
 * every page and the footer carries both documents, so this component has one
 * job left — the way back. It is an icon by design: the brand is already on
 * screen, and repeating "volver a Medica Permanente" next to it is noise. The
 * accessible name says where it goes, because the arrow cannot.
 */

export const PublicHeader: React.FC = () => {
  const { t } = useTranslation();
  const backLabel = t('legal.page.back');

  return (
    <LayoutActions>
      <a
        href="/"
        aria-label={backLabel}
        title={backLabel}
        className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded border border-hairline px-2.5 text-sm font-semibold text-ink-soft transition hover:bg-subtle hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" />
        <span className="hidden lg:inline">{backLabel}</span>
      </a>
    </LayoutActions>
  );
};

export default PublicHeader;
