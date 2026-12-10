/**
 * Live prices for a set of tokens, read again every minute while the tab is visible. The
 * watchlist, the ticker tape and alerts each ask; CoinGecko answers are cached for a minute, so
 * asking for the same tokens twice costs one call.
 */
import { useEffect, useState } from 'react';
import { cg } from '../cg/client.ts';
import type { TokenMarket } from '../cg/types.ts';
import { fetchTokens } from './prices.ts';

export const PRICE_PERIOD_MS = 60_000;

export interface Prices {
  tokens: ReadonlyMap<string, TokenMarket>;
  /** When the last read finished, or null before the first one. */
  at: number | null;
  error: boolean;
}

export function useTokenPrices(mints: readonly string[], periodMs = PRICE_PERIOD_MS): Prices {
  const [state, setState] = useState<Prices>({ tokens: new Map(), at: null, error: false });
  const key = [...mints].sort().join(',');

  useEffect(() => {
    const list = key ? key.split(',') : [];
    if (!list.length) {
      setState({ tokens: new Map(), at: null, error: false });
      return;
    }
    let live = true;
    const read = () => {
      if (document.visibilityState === 'hidden') return;
      fetchTokens(cg, list)
        .then((tokens) => live && setState({ tokens, at: Date.now(), error: false }))
        .catch(() => live && setState((s) => ({ ...s, error: true })));
    };
    read();
    const id = setInterval(read, periodMs);
    document.addEventListener('visibilitychange', read);
    return () => {
      live = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', read);
    };
  }, [key, periodMs]);

  return state;
}
