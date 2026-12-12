/**
 * The rows the search list shows for what's typed: recent tokens before anything is typed, the
 * pasted address to open, or the search hits. Pure, so the list is tested without a browser.
 */
import type { SearchHit } from './parse.ts';
import type { Recent } from './recent.ts';
import type { SearchState } from './useSearch.ts';

export interface Option {
  /** Stable key, also the option's DOM id suffix. */
  key: string;
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  kind: 'recent' | 'address' | 'hit';
  hit?: SearchHit;
}

export interface ListModel {
  heading: string | null;
  options: Option[];
  /** A line under the list: searching, nothing found, or an error. */
  note: string | null;
}

export function shortMint(mint: string): string {
  return `${mint.slice(0, 4)}…${mint.slice(-4)}`;
}

export function listModel(state: SearchState, recent: readonly Recent[]): ListModel {
  switch (state.status) {
    case 'idle':
      return recent.length
        ? {
            heading: 'Recent',
            options: recent.map((r) => ({ key: `r-${r.mint}`, mint: r.mint, symbol: r.symbol, name: r.name, image: r.image, kind: 'recent' })),
            note: null,
          }
        : { heading: null, options: [], note: null };
    case 'address': {
      const known = recent.find((r) => r.mint === state.mint);
      return {
        heading: null,
        options: [
          {
            key: `a-${state.mint}`,
            mint: state.mint,
            symbol: known?.symbol ?? '',
            name: known?.name || `Open ${shortMint(state.mint)}`,
            image: known?.image ?? null,
            kind: 'address',
          },
        ],
        note: null,
      };
    }
    case 'loading':
    case 'ready': {
      const options = state.hits.map((h) => ({
        key: `h-${h.mint}`,
        mint: h.mint,
        symbol: h.symbol,
        name: h.name,
        image: h.image,
        kind: 'hit' as const,
        hit: h,
      }));
      const note =
        state.status === 'loading'
          ? options.length
            ? null
            : `Searching for “${state.query}”…`
          : options.length
            ? null
            : `No Solana token called “${state.query}” on CoinGecko. Try its ticker, or paste the address.`;
      return { heading: options.length ? 'Tokens' : null, options, note };
    }
    case 'error':
      return { heading: null, options: [], note: state.message };
  }
}

/** Arrow keys move through the options and wrap; -1 means none is active. */
export function moveActive(active: number, count: number, key: 'ArrowDown' | 'ArrowUp'): number {
  if (count === 0) return -1;
  if (key === 'ArrowDown') return active < 0 || active >= count - 1 ? 0 : active + 1;
  return active <= 0 ? count - 1 : active - 1;
}
