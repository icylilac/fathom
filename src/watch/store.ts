/**
 * The watchlist: tokens the visitor starred, kept in localStorage so they survive reloads and
 * show up in every tab. Each entry remembers the price when it was added and the last full read
 * of the token, so the watchlist and alerts can say "since you added it" and "vs avg entry"
 * without reading every token again.
 */
import { isAddress } from '../solana/address.ts';

export const WATCH_KEY = 'fathom.watchlist';
/** Most tokens kept: past this, CoinGecko price checks stop fitting in one call. */
export const MAX_WATCHED = 30;

export interface LastRead {
  at: number;
  avgEntryUsd: number | null;
  /** The nearest breakeven wall above the price at that read, if any. */
  nextWallUsd: number | null;
  underwaterPct: number | null;
}

export interface Watched {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  /** Milliseconds. */
  addedAt: number;
  addedPriceUsd: number | null;
  last: LastRead | null;
}

export type WatchInput = Pick<Watched, 'mint' | 'symbol' | 'name' | 'image'> & { priceUsd: number | null };

export interface WatchStore {
  list: () => readonly Watched[];
  has: (mint: string) => boolean;
  add: (t: WatchInput, now?: number) => void;
  remove: (mint: string) => void;
  toggle: (t: WatchInput, now?: number) => boolean;
  /** Records a full read of a watched token; ignored for tokens not on the list. */
  noteRead: (mint: string, last: LastRead) => void;
  subscribe: (listener: () => void) => () => void;
  /** Re-reads storage, for changes made in another tab. */
  reload: () => void;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const finite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Parses what's stored, keeping only well-formed entries, so a hand-edited or old value can't break the page. */
export function parseWatchlist(raw: string | null): Watched[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: Watched[] = [];
  const seen = new Set<string>();
  for (const row of data) {
    const r = (row ?? {}) as Record<string, unknown>;
    if (typeof r.mint !== 'string' || !isAddress(r.mint) || seen.has(r.mint)) continue;
    seen.add(r.mint);
    const l = (r.last ?? null) as Record<string, unknown> | null;
    out.push({
      mint: r.mint,
      symbol: typeof r.symbol === 'string' ? r.symbol : '',
      name: typeof r.name === 'string' ? r.name : '',
      image: typeof r.image === 'string' ? r.image : null,
      addedAt: finite(r.addedAt) ?? 0,
      addedPriceUsd: finite(r.addedPriceUsd),
      last:
        l && finite(l.at) !== null
          ? { at: finite(l.at)!, avgEntryUsd: finite(l.avgEntryUsd), nextWallUsd: finite(l.nextWallUsd), underwaterPct: finite(l.underwaterPct) }
          : null,
    });
  }
  return out.slice(0, MAX_WATCHED);
}

export function createWatchStore(storage: Storage | null): WatchStore {
  const read = () => {
    try {
      return parseWatchlist(storage?.getItem(WATCH_KEY) ?? null);
    } catch {
      return [];
    }
  };
  let items: readonly Watched[] = read();
  const listeners = new Set<() => void>();
  const commit = (next: readonly Watched[]) => {
    items = next;
    try {
      storage?.setItem(WATCH_KEY, JSON.stringify(next));
    } catch {
      // Private windows can refuse storage; the list still works for this page.
    }
    listeners.forEach((l) => l());
  };

  const store: WatchStore = {
    list: () => items,
    has: (mint) => items.some((w) => w.mint === mint),
    add(t, now = Date.now()) {
      if (!isAddress(t.mint) || store.has(t.mint)) return;
      const entry: Watched = { mint: t.mint, symbol: t.symbol, name: t.name, image: t.image, addedAt: now, addedPriceUsd: t.priceUsd, last: null };
      // Newest first; the oldest falls off past the cap.
      commit([entry, ...items].slice(0, MAX_WATCHED));
    },
    remove(mint) {
      if (store.has(mint)) commit(items.filter((w) => w.mint !== mint));
    },
    toggle(t, now) {
      if (store.has(t.mint)) {
        store.remove(t.mint);
        return false;
      }
      store.add(t, now);
      return true;
    },
    noteRead(mint, last) {
      if (store.has(mint)) commit(items.map((w) => (w.mint === mint ? { ...w, last } : w)));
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
  return store;
}
