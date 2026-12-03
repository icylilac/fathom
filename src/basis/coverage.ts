/**
 * Coverage: how much of the supply has a known cost basis, and from which source. This is the
 * honesty number. A waterline over 3% of supply is a hint, not a map, and the UI says so.
 */
import type { Position, Source } from './types.ts';

export interface BasisCoverage {
  positions: number;
  withBasis: number;
  /** Tokens with a known basis. */
  knownAmount: number;
  /** Percent of total supply with a known basis (0–100), or null without a supply. */
  knownPct: number | null;
  /** Percent of total supply priced by each source. */
  bySourcePct: Record<Source, number>;
  /** Percent of total supply in positions we found but can't price (pools, exchanges, old wallets). */
  unpricedPct: number | null;
}

export type Confidence = 'good' | 'partial' | 'low';

/** At or above these shares of supply with a known basis, the waterline is "good" or "partial". */
export const CONFIDENCE_THRESHOLDS = { good: 25, partial: 8 } as const;

export function basisCoverage(list: readonly Position[], totalSupply: number | null): BasisCoverage {
  const pct = (amount: number) => (totalSupply && totalSupply > 0 ? (amount / totalSupply) * 100 : 0);
  const bySource: Record<Source, number> = { holder: 0, trader: 0, tape: 0 };
  let knownAmount = 0;
  let unpriced = 0;
  let withBasis = 0;
  for (const p of list) {
    if (p.avgBuyUsd !== null && p.basisSource !== null) {
      knownAmount += p.amount;
      bySource[p.basisSource] += p.amount;
      withBasis++;
    } else {
      unpriced += p.amount;
    }
  }
  const hasSupply = totalSupply !== null && totalSupply > 0;
  return {
    positions: list.length,
    withBasis,
    knownAmount,
    knownPct: hasSupply ? pct(knownAmount) : null,
    bySourcePct: { holder: pct(bySource.holder), trader: pct(bySource.trader), tape: pct(bySource.tape) },
    unpricedPct: hasSupply ? pct(unpriced) : null,
  };
}

export function confidence(c: BasisCoverage): Confidence {
  if (c.knownPct === null || c.withBasis === 0) return 'low';
  if (c.knownPct >= CONFIDENCE_THRESHOLDS.good) return 'good';
  if (c.knownPct >= CONFIDENCE_THRESHOLDS.partial) return 'partial';
  return 'low';
}
