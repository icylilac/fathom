/**
 * Where one wallet stands among the token's holders: how its average buy price ranks against
 * everyone else's, weighted by what they hold. Pure, like the rest of the engine.
 */
import type { Position } from './types.ts';

export interface Rank {
  /** Percent (0–100) of the other holders' priced supply that paid more than you: "you bought lower than X%". */
  boughtLowerThan: number;
  /** Percent of that supply that paid less than you. Ties are split between the two. */
  boughtHigherThan: number;
  /** Wallets with a known basis that we compared against. */
  wallets: number;
  /** Tokens with a known basis that we compared against. */
  pricedAmount: number;
}

/** Relative tolerance for "paid the same", so float noise doesn't decide a tie. */
const TIE = 1e-9;

/**
 * Supply-weighted rank of `basis` among priced positions, leaving out `wallet` itself so you
 * aren't compared with yourself. Null when nobody else is priced.
 */
export function basisRank(list: readonly Position[], basis: number, wallet: string): Rank | null {
  let higher = 0;
  let lower = 0;
  let same = 0;
  let wallets = 0;
  for (const p of list) {
    if (p.wallet === wallet || p.avgBuyUsd === null || !(p.amount > 0)) continue;
    wallets++;
    const d = (p.avgBuyUsd - basis) / basis;
    if (d > TIE) higher += p.amount;
    else if (d < -TIE) lower += p.amount;
    else same += p.amount;
  }
  const total = higher + lower + same;
  if (total <= 0) return null;
  return {
    boughtLowerThan: ((higher + same / 2) / total) * 100,
    boughtHigherThan: ((lower + same / 2) / total) * 100,
    wallets,
    pricedAmount: total,
  };
}

export interface Overhead {
  /** Tokens held by others whose breakeven sits between the price and yours. */
  amount: number;
  wallets: number;
  /** Their share of the other holders' priced supply (0–100). */
  pctOfPriced: number;
}

/**
 * The supply that gets back to even before you do on the way up: priced positions whose basis
 * is above the price and below yours. These holders are the sellers a recovery meets first.
 * Zero when you are already above water.
 */
export function overhead(list: readonly Position[], priceUsd: number, basis: number, wallet: string): Overhead {
  let amount = 0;
  let wallets = 0;
  let priced = 0;
  for (const p of list) {
    if (p.wallet === wallet || p.avgBuyUsd === null || !(p.amount > 0)) continue;
    priced += p.amount;
    if (p.avgBuyUsd > priceUsd && p.avgBuyUsd < basis) {
      amount += p.amount;
      wallets++;
    }
  }
  return { amount, wallets, pctOfPriced: priced > 0 ? (amount / priced) * 100 : 0 };
}
