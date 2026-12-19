import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pin } from '../ui/brandIcons';
import type { MarkdownSection } from './MarkdownDocument';

/**
 * The document index, ported from `sober-editorial-html` (`assets/sober.css` +
 * `assets/sober.js`, `build_toc()` in `scripts/assemble.py`).
 *
 * Two layouts, not one:
 *  - `>= 1024px`: `.toc-dock` fixed to the right margin — a tick rail that
 *    scroll-spies the document, with the archival index revealed on hover.
 *  - `< 1024px`: `.mobile-bar` sticky under the app header, showing the current
 *    section next to an "Índice" drawer.
 *
 * The markup, class names and scroll-spy thresholds are the original ones; only
 * the values are ours. The `01`/`02` counters come from the assembler's own
 * numbering, and the leading ordinal is stripped from the heading text because
 * these documents already number their own sections.
 */

interface LegalSectionIndexProps {
  sections: MarkdownSection[];
  /** Accessible name of the navigation region (the document's own title). */
  label: string;
}

const pad = (index: number): string => String(index + 1).padStart(2, '0');

/** The reviewed headings already start with "4. "; the counter says it once. */
const withoutOrdinal = (text: string): string => text.replace(/^\d+[.)]\s*/, '');

export const LegalSectionIndex: React.FC<LegalSectionIndexProps> = ({ sections, label }) => {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '');
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileBarRef = useRef<HTMLDivElement | null>(null);
  /* Pinned by default: the index is the map of the document, not a surprise. */
  const [pinned, setPinned] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mp.toc.pinned') !== 'false';
    } catch {
      return true;
    }
  });

  /*
    Pinned, the panel is a real column: the page grid widens and the document
    keeps its own width, so the index can never sit on top of the text. The root
    class is what the CSS keys on; it is removed when the page unmounts.
  */
  useEffect(() => {
    try {
      window.localStorage.setItem('mp.toc.pinned', String(pinned));
    } catch {
      /* storage blocked: the toggle still works for this session */
    }
    const root = document.documentElement;
    root.classList.toggle('toc-pinned', pinned);
    return () => root.classList.remove('toc-pinned');
  }, [pinned]);

  /* Scroll-spy: same thresholds as sober.js (96 desktop / 110 mobile). */
  useEffect(() => {
    const headings = Array.from(document.querySelectorAll<HTMLElement>('main h2[id], main h3[id]'));
    if (headings.length === 0) return;

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const offset = window.innerWidth >= 1024 ? 96 : 110;
        let currentId = headings[0].id;
        for (const heading of headings) {
          if (heading.getBoundingClientRect().top <= offset) currentId = heading.id;
          else break;
        }
        setActiveId(currentId);
        ticking = false;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [sections]);

  /* Mobile drawer: close on selection, outside tap or Escape. */
  useEffect(() => {
    if (!mobileOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!mobileBarRef.current?.contains(event.target as Node)) setMobileOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  if (sections.length === 0) return null;

  const activeSection = sections.find((section) => section.id === activeId) ?? sections[0];
  const currentLabel = withoutOrdinal(activeSection.text);
  const isActive = (id: string) => id === activeId;

  return (
    <>
      {/* Mobile: sticky INDEX bar + drawer */}
      <div className="mobile-bar no-print -mx-4" ref={mobileBarRef}>
        <div className="mobile-bar-inner mx-auto w-full max-w-shell px-4">
          <div className="mobile-status">
            <span className="mobile-kicker">{t('legal.index.kicker')}</span>
            <span className="toc-current-label">{currentLabel}</span>
          </div>

          <details
            className="mobile-toc"
            open={mobileOpen}
            onToggle={(event) => setMobileOpen(event.currentTarget.open)}
          >
            <summary>{t('legal.index.contents')}</summary>
            <nav className="mobile-toc-panel" aria-label={label}>
              <ul className="mobile-toc-list">
                {sections.map((section, index) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      onClick={() => setMobileOpen(false)}
                      className={`mobile-toc-link${isActive(section.id) ? ' is-active' : ''}`}
                    >
                      <span className="toc-num">{pad(index)}</span>
                      <span className="min-w-0">{withoutOrdinal(section.text)}</span>
                    </a>

                    {section.children.length > 0 && (
                      <ul className="mobile-toc-sublist">
                        {section.children.map((child) => (
                          <li key={child.id}>
                            <a
                              href={`#${child.id}`}
                              onClick={() => setMobileOpen(false)}
                              className={`mobile-toc-link${isActive(child.id) ? ' is-active' : ''}`}
                            >
                              <span className="min-w-0">{child.text}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </details>
        </div>
      </div>

      {/* Desktop: tick rail + hover-revealed index */}
      <aside className={`toc-panel no-print${pinned ? ' is-pinned' : ''}`} aria-label={label}>
        <nav className="toc-popover">
          <div className="toc-header">
            <span>{t('legal.index.title')}</span>
            <button
              type="button"
              onClick={() => setPinned((value) => !value)}
              aria-pressed={pinned}
              aria-label={pinned ? t('legal.index.unpin') : t('legal.index.pin')}
              title={pinned ? t('legal.index.unpin') : t('legal.index.pin')}
              className={`toc-pin${pinned ? ' is-active' : ''}`}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="toc-list">
            {sections.map((section, index) => (
              <li
                key={section.id}
                className={`toc-group${isActive(section.id) ? ' is-expanded' : ''}`}
              >
                <a
                  href={`#${section.id}`}
                  className={`toc-link${isActive(section.id) ? ' is-active' : ''}`}
                >
                  <span className="toc-num">{pad(index)}</span>
                  <span className="min-w-0">{withoutOrdinal(section.text)}</span>
                </a>

                {section.children.length > 0 && (
                  <ul className="toc-sublist">
                    {section.children.map((child) => (
                      <li key={child.id}>
                        <a
                          href={`#${child.id}`}
                          className={`toc-sublink${isActive(child.id) ? ' is-active' : ''}`}
                        >
                          {child.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="toc-rail" aria-hidden="true">
          {sections.map((section) => (
            <React.Fragment key={section.id}>
              <span className={`toc-tick${isActive(section.id) ? ' is-active' : ''}`} />
              {section.children.map((child) => (
                <span
                  key={child.id}
                  className={`toc-tick is-sub${isActive(child.id) ? ' is-active' : ''}`}
                />
              ))}
            </React.Fragment>
          ))}
        </div>
      </aside>
    </>
  );
};

export default LegalSectionIndex;
