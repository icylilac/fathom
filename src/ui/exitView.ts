/**
 * What the cheapest-exit panel shows, worked out without a DOM: the trade size in force, the
 * headline, whether a split is worth mentioning, and the notes on how far to trust the numbers.
 */
import type { Pool } from '../cg/types.ts';
import { planExit, type ExitPlan } from '../exit/plan.ts';
import type { Flag, PoolQuote, Side } from '../exit/quote.ts';
import { finePct, usd } from './format.ts';

export const SIZE_PRESETS = [100, 1_000, 10_000] as const;
export const DEFAULT_SIZE_USD = 1_000;

/** Parses a typed size like "2500", "$2,500", "10k" or "1.5m"; null for anything else. */
export function parseSize(text: string): number | null {
  const m = /^\$?\s*(\d*\.?\d+)\s*([km])?$/i.exec(text.trim().replace(/,/g, ''));
  if (!m) return null;
  const n = Number(m[1]) * (m[2]?.toLowerCase() === 'k' ? 1e3 : m[2]?.toLowerCase() === 'm' ? 1e6 : 1);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** "$2.5k" style labels for size chips. */
export function sizeLabel(n: number): string {
  if (n >= 1e6) return `$${+(n / 1e6).toFixed(1)}m`;
  if (n >= 1e3) return `$${+(n / 1e3).toFixed(1)}k`;
  return `$${Math.round(n)}`;
}

/** A wallet's whole position in USD at the market price, or null when it has none. */
export function positionSizeUsd(balance: number | null | undefined, priceUsd: number | null): number | null {
  if (!balance || !(balance > 0) || priceUsd === null || !(priceUsd > 0)) return null;
  const v = balance * priceUsd;
  return v >= 1 ? v : null;
}

/** "Raydium · USELESS/SOL" */
export function poolLabel(p: Pool, symbol: string): string {
  return `${p.dexName} · ${symbol}/${p.pair.symbol}`;
}

/** A split is worth showing when it uses more than one pool and saves at least $1 and 0.1% of the trade. */
export function splitWorthIt(plan: ExitPlan): boolean {
  const s = plan.split;
  return !!s && s.legs.length > 1 && s.gainUsd >= Math.max(1, plan.sizeUsd * 0.001);
}

export const FLAG_LABEL: Record<Flag, string> = {
  'other-pair': 'paired with another token',
  stale: 'price looks stale',
  thin: 'thin',
  'no-price': 'no price',
};

/** Why each left-out pool was left out, counted: "3 paired with another token, 1 price looks stale". */
export function excludedSummary(excluded: readonly PoolQuote[]): string {
  const counts = new Map<string, number>();
  for (const q of excluded) {
    const reason = (['no-price', 'other-pair', 'stale'] as const).find((f) => q.flags.includes(f)) ?? 'thin';
    counts.set(FLAG_LABEL[reason], (counts.get(FLAG_LABEL[reason]) ?? 0) + 1);
  }
  return [...counts].map(([label, n]) => `${n} ${label}`).join(', ');
}

/** The one-line answer at the top of the panel. */
export function exitHeadline(plan: ExitPlan, symbol: string): string {
  const b = plan.best;
  if (!b) return `No pool trades ${symbol} directly against SOL or a stablecoin.`;
  const verb = plan.side === 'sell' ? 'Selling' : 'Buying';
  const get = plan.side === 'sell' ? `you get about ${usd(b.outUsd)}` : `you get about ${usd(b.outUsd)} worth of ${symbol}`;
  return `${verb} ${usd(plan.sizeUsd)} of ${symbol}: ${poolLabel(b.pool, symbol)} is cheapest, and ${get} (${finePct(-b.cost)} against the market price).`;
}

/** Plain-language notes on how the quotes were made and where they can be wrong. */
export function exitNotes(plan: ExitPlan): string[] {
  const notes: string[] = [];
  notes.push(
    'Each pool is estimated from its reserves on CoinGecko as if it were a constant-product pool, with the fee taken off the input. That is exact for Raydium AMM, CPMM and PumpSwap pools. Concentrated pools (Orca, Raydium CLMM, Meteora DLMM) are usually deeper than this near the price and shallower far from it.',
  );
  const assumed = plan.ranked.filter((q) => !q.fee.known).length;
  if (assumed)
    notes.push(
      `${assumed} of ${plan.ranked.length} fees are the dex's usual fee, not the pool's own: CoinGecko only gives a fee when it is in the pool's name. Dynamic-fee pools can charge more in busy minutes.`,
    );
  if (plan.excluded.length)
    notes.push(
      `Left out of the ranking: ${excludedSummary(plan.excluded)}. Leaving through another token means a second swap, and a stale price is unlikely to fill.`,
    );
  if (plan.ranked.some((q) => q.pool.pair.symbol !== 'USDC' && q.pool.pair.symbol !== 'USDT')) {
    notes.push('SOL is valued at its USD price. Turning it into dollars is one more swap, usually under 0.1% on Solana.');
  }
  notes.push(
    "Aggregators such as Jupiter also route through private market makers that CoinGecko doesn't list, so a real quote can beat this, especially for large sizes. Use this to see which pools carry the depth, then check the final quote in your wallet.",
  );
  return notes;
}

export interface AfterCosts {
  /** Tokens sold at this size. */
  tokens: number;
  /** What those tokens cost the wallet at its average buy price. */
  costBasisUsd: number;
  /** What the exit pays: the split when it is worth taking, otherwise the cheapest pool. */
  outUsd: number;
  realizedUsd: number;
  /** The market price at which this exit would just pay back the wallet's average, costs included. */
  breakevenUsd: number;
}

/** A sell measured against the wallet's own buy price. Null for buys, or without a basis or a pool. */
export function afterCosts(plan: ExitPlan, basisUsd: number | null): AfterCosts | null {
  if (plan.side !== 'sell' || basisUsd === null || !(basisUsd > 0) || !plan.best) return null;
  const tokens = plan.sizeUsd / plan.referenceUsd;
  const outUsd = splitWorthIt(plan) && plan.split ? plan.split.outUsd : plan.best.outUsd;
  const keep = outUsd / plan.sizeUsd;
  const costBasisUsd = tokens * basisUsd;
  return { tokens, costBasisUsd, outUsd, realizedUsd: outUsd - costBasisUsd, breakevenUsd: keep > 0 ? basisUsd / keep : Infinity };
}

export interface CostPoint {
  sizeUsd: number;
  /** All-in cost against the market price at this size, best route (split when it pays): 0.012 = 1.2%. */
  cost: number;
}

/**
 * How the all-in cost grows with size: the plan at `points` sizes spaced evenly on a log scale
 * from `minUsd` to `maxUsd`. Sizes with no route are left out.
 */
export function costCurve(pools: readonly Pool[], side: Side, priceUsd: number | null, minUsd: number, maxUsd: number, points = 24): CostPoint[] {
  const out: CostPoint[] = [];
  for (let i = 0; i < points; i++) {
    const sizeUsd = minUsd * (maxUsd / minUsd) ** (i / Math.max(1, points - 1));
    const plan = planExit(pools, side, sizeUsd, priceUsd);
    if (!plan?.best) continue;
    const cost = splitWorthIt(plan) && plan.split ? plan.split.cost : plan.best.cost;
    if (Number.isFinite(cost)) out.push({ sizeUsd, cost });
  }
  return out;
}
