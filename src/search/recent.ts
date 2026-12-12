/**
 * Tokens the visitor opened lately, newest first, kept in localStorage so the home page and the
 * search list can offer them again. Only what's needed to show a row is kept: no prices, no wallets.
 */
import { isAddress } from '../solana/address.ts';

export const RECENT_KEY = 'fathom.recent';
export const MAX_RECENT = 8;

export interface Recent {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  /** Milliseconds. */
  at: number;
}

export interface RecentStore {
  list: () => readonly Recent[];
  /** Moves the token to the front, adding it if new. */
  note: (t: Omit<Recent, 'at'>, now?: number) => void;
  remove: (mint: string) => void;
  clear: () => void;
  subscribe: (listener: () => void) => () => void;
  reload: () => void;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

export function parseRecent(raw: string | null): Recent[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: Recent[] = [];
  const seen = new Set<string>();
  for (const row of data) {
    const r = (row ?? {}) as Record<string, unknown>;
    if (typeof r.mint !== 'string' || !isAddress(r.mint) || seen.has(r.mint)) continue;
    seen.add(r.mint);
    out.push({
      mint: r.mint,
      symbol: typeof r.symbol === 'string' ? r.symbol : '',
      name: typeof r.name === 'string' ? r.name : '',
      image: typeof r.image === 'string' ? r.image : null,
      at: typeof r.at === 'number' && Number.isFinite(r.at) ? r.at : 0,
    });
  }
  return out.slice(0, MAX_RECENT);
}

export function createRecentStore(storage: Storage | null): RecentStore {
  const read = () => {
    try {
      return parseRecent(storage?.getItem(RECENT_KEY) ?? null);
    } catch {
      return [];
    }
  };
  let items: readonly Recent[] = read();
  const listeners = new Set<() => void>();
  const commit = (next: readonly Recent[]) => {
    items = next;
    try {
      storage?.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Private windows can refuse storage; the list still works for this page.
    }
    listeners.forEach((l) => l());
  };
  return {
    list: () => items,
    note(t, now = Date.now()) {
      if (!isAddress(t.mint)) return;
      const prev = items.find((r) => r.mint === t.mint);
      // A later visit may know the symbol when the first one didn't.
      const entry: Recent = {
        mint: t.mint,
        symbol: t.symbol || prev?.symbol || '',
        name: t.name || prev?.name || '',
        image: t.image ?? prev?.image ?? null,
        at: now,
      };
      commit([entry, ...items.filter((r) => r.mint !== t.mint)].slice(0, MAX_RECENT));
    },
    remove(mint) {
      if (items.some((r) => r.mint === mint)) commit(items.filter((r) => r.mint !== mint));
    },
    clear() {
      if (items.length) commit([]);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reload() {
      items = read();
      listeners.forEach((l) => l());
    },
  };
}
