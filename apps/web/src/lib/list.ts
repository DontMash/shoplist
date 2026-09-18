export const SORT_OPTIONS = [
  ['manual', 'Manual order'],
  ['created-asc', 'Added first'],
  ['created-desc', 'Newest first'],
  ['name-asc', 'Name (A–Z)'],
  ['name-desc', 'Name (Z–A)'],
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number][0];

export const SORT_VALUES = new Set<string>(SORT_OPTIONS.map(([value]) => value));

export interface ListItem {
  id: string;
  name: string;
  position?: number;
  amount?: string;
  collected?: boolean;
  createdAt?: number;
  updatedAt?: number;
  by?: string | null;
  lastEditedBy?: string | null;
}

export interface ListParticipant {
  clientId: string;
  name: string;
  color: string;
}

export interface ListPreferences {
  sort: SortValue;
  groupCollected: boolean;
}

export const uid = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
};

export function initials(name: unknown): string {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => [...part][0].toUpperCase())
    .join('') || '?';
}

const LIST_ID = /^[A-Za-z0-9_-]{4,40}$/;
const HASH_INVITE = /^#\/(?:join|list)\/([A-Za-z0-9_-]{4,40})$/;

export function extractListId(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  if (LIST_ID.test(text)) return text;

  const hash = text.startsWith('#') ? text : text.startsWith('/#') ? text.slice(1) : (() => {
    try { return new URL(text).hash; } catch { return ''; }
  })();
  const match = hash.match(HASH_INVITE);
  return match ? match[1] : null;
}

export function sortItems(items: ListItem[], preferences: ListPreferences): ListItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      if (preferences.groupCollected && Boolean(a.item.collected) !== Boolean(b.item.collected)) {
        return a.item.collected ? 1 : -1;
      }
      if (preferences.sort === 'manual') return a.index - b.index;
      const order = preferences.sort === 'created-desc'
        ? (b.item.createdAt || 0) - (a.item.createdAt || 0)
        : preferences.sort === 'name-asc'
          ? String(a.item.name).localeCompare(String(b.item.name), undefined, { sensitivity: 'base' })
          : preferences.sort === 'name-desc'
            ? String(b.item.name).localeCompare(String(a.item.name), undefined, { sensitivity: 'base' })
            : (a.item.createdAt || 0) - (b.item.createdAt || 0);
      return order || a.index - b.index;
    })
    .map(({ item }) => item);
}

export function moveItem(items: ListItem[], fromIndex: number, toIndex: number): ListItem[] {
  if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length || fromIndex === toIndex) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
