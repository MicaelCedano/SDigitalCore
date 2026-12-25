import { validQuery } from '../services/native';

export const MAX_RECENTS = 8;

/**
 * Búsquedas recientes guardadas solo en este teléfono.
 * La demo y la cuenta real se guardan por separado; las de la cuenta real
 * llevan el id de su dueño y se borran al cerrar sesión.
 */
export type Recents = {
  demo: string[];
  live: { owner: string; items: string[] } | null;
};
export const EMPTY_RECENTS: Recents = { demo: [], live: null };

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const query = entry.trim();
    if (!validQuery(query) || seen.has(query)) continue;
    seen.add(query);
    items.push(query);
    if (items.length === MAX_RECENTS) break;
  }
  return items;
}

export function readRecents(value: unknown): Recents {
  if (!value || typeof value !== 'object') return EMPTY_RECENTS;
  const data = value as { demo?: unknown; live?: unknown };
  const live = data.live as { owner?: unknown; items?: unknown } | null;
  return {
    demo: cleanList(data.demo),
    live:
      live && typeof live === 'object' && typeof live.owner === 'string' && live.owner
        ? { owner: live.owner, items: cleanList(live.items) }
        : null,
  };
}

/** Lo más nuevo primero, sin duplicados y con un máximo de 8. */
export function pushRecent(items: string[], query: string): string[] {
  const value = query.trim();
  if (!validQuery(value)) return items;
  return [value, ...items.filter(item => item !== value)].slice(0, MAX_RECENTS);
}

export function recentsFor(
  recents: Recents,
  mode: 'demo' | 'live' | null,
  userId: string | undefined,
): string[] {
  if (mode === 'demo') return recents.demo;
  if (mode === 'live' && userId && recents.live?.owner === userId)
    return recents.live.items;
  return [];
}

export function withRecent(
  recents: Recents,
  mode: 'demo' | 'live' | null,
  userId: string | undefined,
  query: string,
): Recents {
  if (mode === 'demo')
    return { ...recents, demo: pushRecent(recents.demo, query) };
  if (mode === 'live' && userId)
    return {
      ...recents,
      live: {
        owner: userId,
        items: pushRecent(recentsFor(recents, mode, userId), query),
      },
    };
  return recents;
}

export function withoutRecents(
  recents: Recents,
  mode: 'demo' | 'live' | null,
): Recents {
  if (mode === 'demo') return { ...recents, demo: [] };
  if (mode === 'live') return { ...recents, live: null };
  return recents;
}
