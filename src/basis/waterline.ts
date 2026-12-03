/**
 * The waterline: the supply-weighted average buy price of every position with a known basis.
 * Below it, the typical token is held at a loss. Alongside it, the share of supply that is
 * underwater at the current price, counted position by position (not from the average).
 */
import type { Position } from './types.ts';

export interface Waterline {
  /** Supply-weighted average buy price, or null when nothing is priced. */
  priceUsd: number | null;
  /** Tokens held above the current price (cost basis > price). */
  underwaterAmount: number;
  /** Percent of the priced supply that is underwater (0–100). */
  underwaterPct: number | null;
  /** Percent of total supply that we know is underwater (0–100). A floor, since the rest is unpriced. */
  underwaterSupplyPct: number | null;
  /** Current price over the waterline, minus 1: −0.4 means the price is 40% below it. */
  gap: number | null;
}

export function waterline(list: readonly Position[], priceUsd: number | null, totalSupply: number | null): Waterline {
  let amount = 0;
  let cost = 0;
  let under = 0;
  for (const p of list) {
    if (p.avgBuyUsd === null || !(p.amount > 0)) continue;
    amount += p.amount;
    cost += p.amount * p.avgBuyUsd;
    if (priceUsd !== null && p.avgBuyUsd > priceUsd) under += p.amount;
  }
  const line = amount > 0 ? cost / amount : null;
  const known = priceUsd !== null && amount > 0;
  return {
    priceUsd: line,
    underwaterAmount: under,
    underwaterPct: known ? (under / amount) * 100 : null,
    underwaterSupplyPct: known && totalSupply && totalSupply > 0 ? (under / totalSupply) * 100 : null,
    gap: line !== null && priceUsd !== null ? priceUsd / line - 1 : null,
  };
}
