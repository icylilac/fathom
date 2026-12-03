import type { Holder } from './types.ts';

export interface HolderCoverage {
  holders: number;
  withBasis: number;
  /** Percent of total supply held by these holders. */
  supplyPct: number;
  /** Percent of total supply whose buy price CoinGecko knows. */
  knownSupplyPct: number;
  /** Supply-weighted average buy price of the holders we know, or null. */
  avgBuyUsd: number | null;
}

/** How much of the supply the top-holders endpoint can price. The tape fills the rest (Day 2). */
export function holderCoverage(list: Holder[]): HolderCoverage {
  const known = list.filter((h) => h.avgBuyUsd !== null);
  const knownAmount = known.reduce((s, h) => s + h.amount, 0);
  return {
    holders: list.length,
    withBasis: known.length,
    supplyPct: list.reduce((s, h) => s + h.pct, 0),
    knownSupplyPct: known.reduce((s, h) => s + h.pct, 0),
    avgBuyUsd: knownAmount > 0 ? known.reduce((s, h) => s + h.amount * (h.avgBuyUsd ?? 0), 0) / knownAmount : null,
  };
}

export const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
