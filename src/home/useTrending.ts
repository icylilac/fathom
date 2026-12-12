/** The home page's trending strip: one CoinGecko call, shared at the edge with the board's list. */
import { useEffect, useState } from 'react';
import { fetchTrending, type TrendingToken } from '../board/trending.ts';
import { cg } from '../cg/client.ts';
import { trendingStrip } from './model.ts';

export type TrendingState = { status: 'loading' } | { status: 'ready'; tokens: TrendingToken[] } | { status: 'error' };

export function useTrending(): TrendingState {
  const [state, setState] = useState<TrendingState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    // The board's default window and first page, so the edge cache answers both.
    fetchTrending(cg, { duration: '6h', limit: 20, maxPages: 1 }).then(
      (list) => live && setState({ status: 'ready', tokens: trendingStrip(list) }),
      () => live && setState({ status: 'error' }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}
