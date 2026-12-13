import React from 'react';

/**
 * Renders the Markdown subset the published legal documents actually use —
 * `#`, `##`, `###`, paragraphs, `-` bullet lists, `**bold**`, `` `code` ``,
 * `---` and bare `https://` URLs. Nothing else, and no dependency.
 *
 * The parser is exported so a page builds its section index from the same
 * blocks the renderer draws: one parse, one set of anchors, no second reading
 * of the markdown that could drift. Only `##` headings carry an id — those are
 * exactly the sections the index lists.
 *
 * Every node is built with React, so the text is escaped by React itself and
 * there is no HTML injection path: no `dangerouslySetInnerHTML` anywhere. URLs
 * are only recognised when they start with `http(s)://`, so a document can
 * never smuggle a `javascript:` destination into a link.
 */

export type MarkdownBlock =
  | { kind: 'h1'; text: string }
  | { kind: 'h2'; text: string; id: string }
  | { kind: 'h3'; text: string; id: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'rule' };

export interface MarkdownSection {
  id: string;
  text: string;
  /** The `###` headings that live under this `##`, in document order. */
  children: { id: string; text: string }[];
}

/**
 * Anchor slug for an `##`: lowercase, accents folded, every run of
 * non-alphanumerics collapsed into a single hyphen. `4. Qué sale de tu equipo`
 * becomes `4-que-sale-de-tu-equipo`, the id and the index href alike.
 */
export const headingSlug = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Two headings with the same text still get two targets: `…`, `…-2`, `…-3`. */
const uniqueSlug = (text: string, used: Set<string>): string => {
  const base = headingSlug(text) || 'section';
  let id = base;
  let suffix = 2;
  while (used.has(id)) {
    id = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
};

/**
 * Built from a fresh instance on every call: `renderInline` recurses into bold
 * spans and a shared `/g` regex would clobber its own cursor.
 */
const inlinePattern = () => /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s<>()*`]+)/g;
const TRAILING_URL_PUNCTUATION = /[.,;:]+$/;

const renderInline = (text: string, keyPrefix: string): React.ReactNode[] => {
  const pattern = inlinePattern();
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let index = 0;
  let match = pattern.exec(text);

  while (match) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));

    const token = match[0];
    const key = `${keyPrefix}-${index}`;
    index += 1;

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={key} className="font-bold text-ink">
          {renderInline(token.slice(2, -2), key)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      nodes.push(
        <code key={key} className="rounded bg-muted px-1 py-0.5 text-ink">
          {token.slice(1, -1)}
        </code>
      );
    } else {
      // A sentence-ending period belongs to the prose, not to the href.
      const href = token.replace(TRAILING_URL_PUNCTUATION, '');
      const trailing = token.slice(href.length);
      nodes.push(
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-accent-ink underline underline-offset-2 hover:text-accent-strong"
        >
          {href}
        </a>
      );
      if (trailing) nodes.push(trailing);
    }

    cursor = match.index + token.length;
    match = pattern.exec(text);
  }

  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
};

export const parseMarkdown = (markdown: string): MarkdownBlock[] => {
  const blocks: MarkdownBlock[] = [];
  const headingIds = new Set<string>();
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    blocks.push({ kind: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length === 0) return;
    blocks.push({ kind: 'list', items: list });
    list = [];
  };

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (line === '') {
      flushParagraph();
      flushList();
      continue;
    }

    if (line === '---') {
      flushParagraph();
      flushList();
      blocks.push({ kind: 'rule' });
      continue;
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const text = heading[2].trim();
      if (heading[1].length === 2) {
        blocks.push({ kind: 'h2', text, id: uniqueSlug(text, headingIds) });
      } else if (heading[1].length === 3) {
        blocks.push({ kind: 'h3', text, id: uniqueSlug(text, headingIds) });
      } else {
        blocks.push({ kind: 'h1', text });
      }
      continue;
    }

    if (line.startsWith('- ')) {
      flushParagraph();
      list.push(line.slice(2).trim());
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks;
};

/** The `##` headings of a parsed document, in order: what a page index lists. */
export const markdownSections = (blocks: MarkdownBlock[]): MarkdownSection[] => {
  const sections: MarkdownSection[] = [];
  for (const block of blocks) {
    if (block.kind === 'h2') {
      sections.push({ id: block.id, text: block.text, children: [] });
    } else if (block.kind === 'h3' && sections.length > 0) {
      sections[sections.length - 1].children.push({ id: block.id, text: block.text });
    }
  }
  return sections;
};

const HEADING_CLASS: Record<'h1' | 'h2' | 'h3', string> = {
  h1: 'text-2xl font-bold tracking-tight text-ink first:mt-0 sm:text-3xl',
  // `scroll-mt-24` keeps an anchored section clear of the sticky public header.
  h2: 'mt-8 scroll-mt-24 text-lg font-bold tracking-tight text-ink first:mt-0 sm:text-xl',
  h3: 'mt-6 scroll-mt-24 text-base font-bold text-ink first:mt-0',
};

interface MarkdownDocumentProps {
  blocks: MarkdownBlock[];
}

export const MarkdownDocument: React.FC<MarkdownDocumentProps> = ({ blocks }) => {
  return (
    <div className="text-base text-ink-soft">
      {blocks.map((block, blockIndex) => {
        const key = `block-${blockIndex}`;

        if (block.kind === 'rule') {
          return <hr key={key} className="my-8 border-t border-line" />;
        }

        if (block.kind === 'list') {
          return (
            <ul key={key} className="mt-3 list-disc space-y-2 pl-5">
              {block.items.map((item, itemIndex) => (
                <li key={`${key}-${itemIndex}`}>{renderInline(item, `${key}-${itemIndex}`)}</li>
              ))}
            </ul>
          );
        }

        if (block.kind === 'paragraph') {
          return (
            <p key={key} className="mt-3 first:mt-0">
              {renderInline(block.text, key)}
            </p>
          );
        }

        if (block.kind === 'h2') {
          return (
            <h2 key={key} id={block.id} className={HEADING_CLASS.h2}>
              {block.text}
            </h2>
          );
        }

        const Heading = block.kind;
        return (
          <Heading
            key={key}
            id={block.kind === 'h3' ? block.id : undefined}
            className={HEADING_CLASS[block.kind]}
          >
            {block.text}
          </Heading>
        );
      })}
    </div>
  );
};

export default MarkdownDocument;
