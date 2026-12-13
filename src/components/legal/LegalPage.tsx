import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { type LegalDocument } from '../../legal/legalDocuments';
import { LegalSectionIndex } from './LegalSectionIndex';
import { MarkdownDocument, markdownSections, parseMarkdown } from './MarkdownDocument';
import { PublicHeader } from './PublicHeader';

/**
 * Public shell for the legal documents. No vault, no session, no onboarding:
 * a reviewer with an empty browser must land on the text.
 *
 * The markdown is parsed once. The same blocks feed the section index and the
 * renderer, so the index anchors and the heading ids cannot disagree. Chrome
 * around the document — the sticky public header and the section index — reuses
 * existing `t()` keys; the body is the reviewed markdown, untouched. The page
 * ends with the document itself: the site footer already links to the other
 * legal documents.
 */

interface LegalPageProps {
  doc: LegalDocument;
}

export const LegalPage: React.FC<LegalPageProps> = ({ doc }) => {
  const { t } = useTranslation();

  useEffect(() => {
    const previous = document.title;
    document.title = `${doc.title || t('legal.page.titleFallback')} · ${t('app.name')}`;
    return () => {
      document.title = previous;
    };
  }, [doc.title, t]);

  const blocks = useMemo(() => parseMarkdown(doc.markdown), [doc.markdown]);
  const sections = useMemo(() => markdownSections(blocks), [blocks]);

  return (
    <div className="bg-canvas">
      <PublicHeader />

      <div className="toc-layout mx-auto w-full max-w-shell px-4 pb-10 pt-4 sm:pt-6">
        <LegalSectionIndex
          sections={sections}
          label={doc.title || t('legal.page.titleFallback')}
        />

        <main className="mt-4 min-w-0 sm:mt-6">
          <MarkdownDocument blocks={blocks} />
        </main>
      </div>
    </div>
  );
};

export default LegalPage;
