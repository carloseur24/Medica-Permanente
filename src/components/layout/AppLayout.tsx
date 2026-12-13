import React, { createContext, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '../ui/BrandMark';
import { LEGAL_DOCUMENTS } from '../../legal/legalDocuments';

/**
 * The chrome every page inherits.
 *
 * One fixed header (brand in the top-left corner, page controls on the right)
 * and one fixed footer (copyright + the two public documents). Pages render
 * their own content and never draw the mark, the bar or the footer themselves —
 * `page-shell` already reserves the space they take.
 *
 * Page controls reach the bar through `LayoutActions`, a portal: a page drops
 * `<LayoutActions>…</LayoutActions>` in its tree and the nodes land in the
 * header, so removing a page's private header is a one-line change.
 */

const ActionsSlot = createContext<HTMLElement | null>(null);

export const LayoutActions: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const target = useContext(ActionsSlot);
  return target ? createPortal(children, target) : null;
};

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const [actionsNode, setActionsNode] = useState<HTMLDivElement | null>(null);
  const year = new Date().getFullYear();

  return (
    <ActionsSlot.Provider value={actionsNode}>
      <div className="flex min-h-screen flex-col bg-canvas">
        <header className="no-print fixed inset-x-0 top-0 z-40 border-b border-hairline bg-surface">
          <div className="flex h-16 w-full items-center gap-3 px-4 sm:px-6">
            <BrandMark variant="stacked" className="h-[2.6rem] w-auto shrink-0" />
            <div ref={setActionsNode} className="ml-auto flex min-w-0 items-center gap-2" />
          </div>
        </header>

        <main className="page-shell flex-1">{children}</main>

        <footer className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface">
          <div className="flex h-9 w-full items-center justify-between gap-3 px-4 text-xs text-ink-muted sm:px-6">
            <span className="truncate">{t('legal.footer.copyright', { year })}</span>
            <nav aria-label={t('legal.links.navLabel')} className="flex shrink-0 items-center gap-4">
              <a
                href={LEGAL_DOCUMENTS.privacidad.path}
                className="font-semibold text-accent-ink hover:underline"
              >
                {t('legal.footer.privacy')}
              </a>
              <a
                href={LEGAL_DOCUMENTS.terminos.path}
                className="font-semibold text-accent-ink hover:underline"
              >
                {t('legal.footer.terms')}
              </a>
            </nav>
          </div>
        </footer>
      </div>
    </ActionsSlot.Provider>
  );
};

export default AppLayout;
