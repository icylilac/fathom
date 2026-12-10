/** What the watchlist shows for each token: today's price against when it was added and against its last full read. */
import type { TokenMarket } from '../cg/types.ts';
import { changeSince } from './prices.ts';
import type { Watched } from './store.ts';

export interface WatchRow {
  watched: Watched;
  priceUsd: number | null;
  /** Price now against the price when it was starred. */
  sinceAdded: number | null;
  /** Price now against the holders' avg entry at the last full read. */
  vsAvgEntry: number | null;
  /** How far the price must rise to reach the next wall from the last read (0.2 = +20%); null when there's none or it's been passed. */
  toNextWall: number | null;
}

export function watchRows(list: readonly Watched[], tokens: ReadonlyMap<string, TokenMarket>): WatchRow[] {
  return list.map((w) => {
    const priceUsd = tokens.get(w.mint)?.priceUsd ?? null;
    const wall = w.last?.nextWallUsd ?? null;
    return {
      watched: w,
      priceUsd,
      sinceAdded: changeSince(priceUsd, w.addedPriceUsd),
      vsAvgEntry: changeSince(priceUsd, w.last?.avgEntryUsd),
      toNextWall: wall !== null && priceUsd !== null && priceUsd > 0 && wall > priceUsd ? wall / priceUsd - 1 : null,
    };
  });
}

