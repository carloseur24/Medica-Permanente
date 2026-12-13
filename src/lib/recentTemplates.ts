/**
 * Keeps the last used clinical formats so the "Nueva historia" menu can show
 * them first. Everything else is listed alphabetically.
 */

const RECENT_KEY = 'mp.recentTemplates.v1';
const MAX_RECENT = 5;

export function getRecentTemplateIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberTemplateUse(templateId: string): void {
  try {
    const current = getRecentTemplateIds().filter((id) => id !== templateId);
    localStorage.setItem(RECENT_KEY, JSON.stringify([templateId, ...current].slice(0, MAX_RECENT)));
  } catch {
    // Storage unavailable: ordering simply falls back to alphabetical
  }
}

export function sortByRecentThenName<T extends { id: string; label: string }>(items: T[]): T[] {
  const recent = getRecentTemplateIds();
  const rank = (id: string) => {
    const idx = recent.indexOf(id);
    return idx === -1 ? Number.MAX_SAFE_INTEGER : idx;
  };
  return [...items].sort((a, b) => {
    const rankDiff = rank(a.id) - rank(b.id);
    if (rankDiff !== 0) return rankDiff;
    return a.label.localeCompare(b.label, 'es', { sensitivity: 'base' });
  });
}
