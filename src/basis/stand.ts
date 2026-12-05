/**
 * Where one wallet stands among the token's holders: how its average buy price ranks against
 * everyone else's, weighted by what they hold, what it would take to get back to even, and how
 * it compares with the token's best traders. Pure, like the rest of the engine.
 */
import type { Candle, Trader } from '../cg/types.ts';
import type { Position } from './types.ts';
import type { Wall } from './walls.ts';

export function median(values: readonly number[]): number | null {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid]! : (v[mid - 1]! + v[mid]!) / 2;
}

export interface TraderComparison {
  /** Best traders compared: the most profitable, by realized P/L, with a known buy price. */
  count: number;
  medianBasis: number;
  medianSellUsd: number | null;
  medianRealizedUsd: number;
  /** Your basis over their median basis, minus 1: −0.2 means you paid 20% less than the typical best trader. */
  vsMedianBasis: number;
  /** Percent (0–100) of them who paid more than you. */
  paidMorePct: number;
}

/**
 * Compares your entry with the token's best traders. "Best" is the top `top` by realized profit
 * among CoinGecko's top traders. Null when CoinGecko has no traders for the token (it only has
 * them for tokens created after Sep 2023) or none made money.
 */
export function compareTraders(traders: readonly Trader[] | null | undefined, basis: number, wallet: string, top = 10): TraderComparison | null {
  const best = (traders ?? [])
    .filter((t) => t.address !== wallet && t.realizedPnlUsd !== null && t.realizedPnlUsd > 0 && t.avgBuyUsd !== null && t.avgBuyUsd > 0)
    .sort((a, b) => b.realizedPnlUsd! - a.realizedPnlUsd!)
    .slice(0, top);
  if (!best.length) return null;
  const bases = best.map((t) => t.avgBuyUsd!);
  const medianBasis = median(bases)!;
  return {
    count: best.length,
    medianBasis,
    medianSellUsd: median(best.flatMap((t) => (t.avgSellUsd !== null ? [t.avgSellUsd] : []))),
    medianRealizedUsd: median(best.map((t) => t.realizedPnlUsd!))!,
    vsMedianBasis: basis / medianBasis - 1,
    paidMorePct: (bases.filter((b) => b > basis).length / best.length) * 100,
  };
}

export interface Pnl {
  valueUsd: number;
  costUsd: number;
  unrealizedUsd: number;
  /** Price over your basis, minus 1: −0.3 means you are down 30%. */
  returnPct: number;
  /** How far the price must rise to reach your basis (0.5 = +50%), or 0 when you are above it. */
  toBreakeven: number;
  underwater: boolean;
}

export function pnl(amount: number, basis: number, priceUsd: number): Pnl {
  const valueUsd = amount * priceUsd;
  const costUsd = amount * basis;
  return {
    valueUsd,
    costUsd,
    unrealizedUsd: valueUsd - costUsd,
    returnPct: priceUsd / basis - 1,
    toBreakeven: Math.max(0, basis / priceUsd - 1),
    underwater: basis > priceUsd,
  };
}

export interface WallsInWay {
  walls: Wall[];
  /** Tokens in those walls, and their share of total supply (0–100) when known. */
  amount: number;
  supplyPct: number | null;
}

/** Breakeven walls that sit between the price and your breakeven: the selling a recovery must absorb first. */
export function wallsInWay(walls: readonly Wall[], priceUsd: number, basis: number): WallsInWay {
  const inWay = basis > priceUsd ? walls.filter((w) => w.priceUsd > priceUsd && w.priceUsd < basis) : [];
  const amount = inWay.reduce((s, w) => s + w.amount, 0);
  const known = inWay.every((w) => w.supplyPct !== null);
  return { walls: inWay, amount, supplyPct: known ? inWay.reduce((s, w) => s + (w.supplyPct ?? 0), 0) : null };
}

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

export interface LastAt {
  /** Unix seconds of the latest candle whose range includes the price, or null if none does. */
  t: number | null;
  /** Where the price sits against the whole chart when no candle includes it. */
  where: 'traded' | 'below' | 'above' | 'no-chart';
}

/**
 * When the token last traded at `priceUsd`, from the chart's candles. This turns a buy price into
 * a time: an average of $0.05 "matches the price on Nov 20", or sits below anything in the window,
 * which means an entry from before it.
 */
export function lastAt(candles: readonly Candle[], priceUsd: number): LastAt {
  if (!candles.length) return { t: null, where: 'no-chart' };
  const sorted = [...candles].sort((a, b) => b.t - a.t);
  for (const c of sorted) if (c.l <= priceUsd && priceUsd <= c.h) return { t: c.t, where: 'traded' };
  const low = Math.min(...candles.map((c) => c.l));
  return { t: null, where: priceUsd < low ? 'below' : 'above' };
}

export interface StandInput {
  wallet: string;
  /** Tokens the wallet holds now. */
  amount: number;
  /** Its average buy price. */
  basis: number;
  priceUsd: number | null;
  /** The token's book, from the cost-basis engine. */
  positions: readonly Position[];
  waterlineUsd: number | null;
  walls: readonly Wall[];
  traders?: readonly Trader[] | null;
  candles?: readonly Candle[];
}

export interface Stand {
  pnl: Pnl | null;
  rank: Rank | null;
  overhead: Overhead | null;
  inWay: WallsInWay | null;
  traders: TraderComparison | null;
  /** Your basis over the waterline, minus 1: −0.4 means you paid 40% less than the average holder. */
  vsWaterline: number | null;
  basisLastAt: LastAt;
  waterlineLastAt: LastAt | null;
}

/** Every "where you stand" measure for one wallet, in one pure call. */
export function whereYouStand(input: StandInput): Stand {
  const { wallet, amount, basis, priceUsd, positions, waterlineUsd, walls, traders, candles = [] } = input;
  const priced = priceUsd !== null && priceUsd > 0;
  return {
    pnl: priced ? pnl(amount, basis, priceUsd) : null,
    rank: basisRank(positions, basis, wallet),
    overhead: priced ? overhead(positions, priceUsd, basis, wallet) : null,
    inWay: priced ? wallsInWay(walls, priceUsd, basis) : null,
    traders: compareTraders(traders, basis, wallet),
    vsWaterline: waterlineUsd !== null && waterlineUsd > 0 ? basis / waterlineUsd - 1 : null,
    basisLastAt: lastAt(candles, basis),
    waterlineLastAt: waterlineUsd !== null ? lastAt(candles, waterlineUsd) : null,
  };
}
