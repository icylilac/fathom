/**
 * One line of the Underwater Board: a trending token and the few numbers that decide where it
 * ranks. Pure, so the board's arithmetic is tested without the network.
 */
import type { Analysis } from '../analysis/load.ts';
import type { Confidence } from '../basis/coverage.ts';
import type { TrendingToken } from './trending.ts';

export interface BoardRow {
  token: TrendingToken;
  priceUsd: number | null;
  /** Supply-weighted average buy price. */
  waterlineUsd: number | null;
  /** Price over the waterline, minus 1: −0.3 means 30% below it. */
  gap: number | null;
  /** Percent of the priced supply held above the current price. */
  underwaterPct: number | null;
  /** Percent of all supply known to be underwater: a floor. */
  underwaterSupplyPct: number | null;
  /** Percent of supply with a known buy price. */
  knownPct: number | null;
  confidence: Confidence;
  /** The closest breakeven wall above the price, if any. */
  wall: { priceUsd: number; distance: number; share: number } | null;
  walls: number;
  /** Wallets with a known buy price behind the numbers. */
  pricedWallets: number;
  calls: number;
}

export function boardRow(token: TrendingToken, a: Analysis): BoardRow {
  const w = a.waterline;
  // Walls come nearest first; keep the closest one above the price.
  const near = a.walls.find((x) => x.distance > 0) ?? null;
  return {
    token,
    // The analysis price is CoinGecko's token price across pools; the pool's is a fallback.
    priceUsd: a.token.priceUsd ?? token.priceUsd,
    waterlineUsd: w.priceUsd,
    gap: w.gap,
    underwaterPct: w.underwaterPct,
    underwaterSupplyPct: w.underwaterSupplyPct,
    knownPct: a.coverage.knownPct,
    confidence: a.confidence,
    wall: near ? { priceUsd: near.priceUsd, distance: near.distance, share: near.share } : null,
    walls: a.walls.length,
    pricedWallets: a.coverage.withBasis,
    calls: a.calls,
  };
}
