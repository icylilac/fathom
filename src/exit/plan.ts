/**
 * Everything the cheapest-exit panel shows for one trade: the market price it is measured
 * against, every pool's quote, the cheapest single pool and the best split.
 */
import type { Pool } from '../cg/types.ts';
import { isExitAsset, quoteExits, type ExitQuotes, type PoolQuote, type Side } from './quote.ts';
import { splitTrade, type SplitPlan } from './split.ts';

export interface ExitPlan extends ExitQuotes {
  best: PoolQuote | null;
  split: SplitPlan | null;
  /** Reserves in pools that trade the token directly against SOL or a stablecoin. */
  directReserveUsd: number;
}

/**
 * The price to measure against: CoinGecko's token price when it has one, otherwise the
 * reserve-weighted median price of the direct pools.
 */
export function referencePrice(pools: readonly Pool[], tokenPriceUsd: number | null): number | null {
  if (tokenPriceUsd !== null && tokenPriceUsd > 0) return tokenPriceUsd;
  const priced = pools.filter((p) => isExitAsset(p.pair.address) && (p.priceUsd ?? 0) > 0 && (p.reserveUsd ?? 0) > 0).sort((a, b) => a.priceUsd! - b.priceUsd!);
  const total = priced.reduce((s, p) => s + p.reserveUsd!, 0);
  let seen = 0;
  for (const p of priced) {
    seen += p.reserveUsd!;
    if (seen >= total / 2) return p.priceUsd;
  }
  return null;
}

export function planExit(pools: readonly Pool[], side: Side, sizeUsd: number, tokenPriceUsd: number | null): ExitPlan | null {
  const ref = referencePrice(pools, tokenPriceUsd);
  if (ref === null) return null;
  const quotes = quoteExits(pools, side, sizeUsd, ref);
  const best = quotes.ranked[0] ?? null;
  const split = best
    ? splitTrade(
        quotes.ranked.map((q) => q.pool),
        side,
        sizeUsd,
        ref,
      )
    : null;
  const directReserveUsd = pools.filter((p) => isExitAsset(p.pair.address)).reduce((s, p) => s + (p.reserveUsd ?? 0), 0);
  return { ...quotes, best, split, directReserveUsd };
}
