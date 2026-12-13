/**
 * Human search for patient records.
 *
 * Rules:
 * - Accents and symbols never block a match: "María" == "maria".
 * - Apostrophes, dashes and dots are ignored: "O'Clarence" == "oclarence".
 * - Numbers work with or without separators: "V-24.812.390" == "24812390".
 * - Every typed word must appear somewhere in the record.
 */

export function normalizeText(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Compact form: "V-24.812.390" -> "v24812390" */
export function compactText(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

export function tokenize(query: string): string[] {
  return normalizeText(query).split(' ').filter(Boolean);
}

/**
 * Returns true when every token of the query is found in at least one of the
 * provided haystacks, either as a loose token or inside the compact form.
 */
export function matchesQuery(haystacks: Array<string | undefined | null>, query: string): boolean {
  const tokens = tokenize(query);
  if (tokens.length === 0) return true;

  const normalized = haystacks.map((h) => normalizeText(h));
  const compacted = haystacks.map((h) => compactText(h));
  const joinedTokens = normalized.join(' ').split(' ');
  const joinedCompact = compacted.join('');
  const compactQuery = compactText(query);

  return tokens.every(
    (token) => joinedTokens.some((t) => t.includes(token)) || joinedCompact.includes(compactQuery)
  );
}

export type TimeFilter = 'all' | '30d' | '90d' | '12m';

/**
 * Translation keys for the period filter. Copy lives in `src/i18n/es.json`
 * (`histories.period*`), never in this file.
 */
export const TIME_FILTER_KEYS: Record<TimeFilter, string> = {
  all: 'histories.periodAll',
  '30d': 'histories.period30',
  '90d': 'histories.period90',
  '12m': 'histories.periodYear',
};

export function isWithinTimeFilter(
  isoDate: string | undefined,
  filter: TimeFilter,
  now = Date.now()
): boolean {
  if (filter === 'all') return true;
  if (!isoDate) return false;
  const then = new Date(isoDate).getTime();
  if (Number.isNaN(then)) return false;
  const days = filter === '30d' ? 30 : filter === '90d' ? 90 : 365;
  return now - then <= days * 24 * 60 * 60 * 1000;
}
