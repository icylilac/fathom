/**
 * Quotes one trade size against every pool that trades the token and ranks them by what the trade
 * really costs: the pool's price against the market, its fee, and its price impact at that size.
 *
 * Sizes are in USD at the market price, so a sell of $1,000 means the tokens worth $1,000 at
 * CoinGecko's price. "Cost" is what you lose against trading the whole size at that price for free.
 */
import type { Pool } from '../cg/types.ts';
import { USD_MINTS, WSOL_MINT } from '../solana/parse.ts';
import { depthAt, swap } from './depth.ts';
import { poolFee, type FeeInfo } from './fees.ts';

export type Side = 'sell' | 'buy';

/** Tokens you can leave into (or arrive from) directly: SOL and the dollar stablecoins. */
export const EXIT_ASSETS = new Set([WSOL_MINT, ...USD_MINTS, 'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB']);

/**
 * - `other-pair`: paired with another long-tail token, so leaving through it means a second swap.
 * - `stale`: the price is far from the market and the pool barely trades, so it is probably not arbitraged.
 * - `thin`: under `THIN_USD` of reserves; any real size moves it.
 * - `no-price`: CoinGecko has no price or reserves for it.
 */
export type Flag = 'other-pair' | 'stale' | 'thin' | 'no-price';

export interface PoolQuote {
  pool: Pool;
  fee: FeeInfo;
  /** The pool's price against the market: +0.01 means 1% above. */
  vsMarket: number | null;
  /** Sell: USD received. Buy: the tokens received, valued at the market price. */
  outUsd: number;
  feeUsd: number;
  /** Loss to price impact at this size, as a fraction. */
  impact: number;
  /** All-in cost against trading the whole size at the market price, as a fraction. Negative is a gain. */
  cost: number;
  /** How much the pool takes (USD in) before price impact reaches 2%. */
  depth2Usd: number;
  flags: Flag[];
}

export interface ExitQuotes {
  side: Side;
  sizeUsd: number;
  /** The market price everything is measured against. */
  referenceUsd: number;
  /** Pools you can trade through directly, cheapest first. */
  ranked: PoolQuote[];
  /** Everything else, kept so the UI can say what was left out and why. */
  excluded: PoolQuote[];
}

export const THIN_USD = 5_000;
/** A pool this far off the market... */
export const STALE_GAP = 0.03;
/** ...with less than this trading through it in a day is treated as stale. */
export const STALE_VOLUME_USD = 1_000;
export const STALE_TRADES = 20;

export function isExitAsset(address: string): boolean {
  return EXIT_ASSETS.has(address);
}

export function flagsFor(pool: Pool, vsMarket: number | null): Flag[] {
  const flags: Flag[] = [];
  if (pool.priceUsd === null || !(pool.priceUsd > 0) || pool.reserveUsd === null || !(pool.reserveUsd > 0)) flags.push('no-price');
  if (!isExitAsset(pool.pair.address)) flags.push('other-pair');
  const quiet = (pool.volume24hUsd ?? 0) < STALE_VOLUME_USD || (pool.trades24h ?? 0) < STALE_TRADES;
  if (vsMarket !== null && Math.abs(vsMarket) > STALE_GAP && quiet) flags.push('stale');
  if ((pool.reserveUsd ?? 0) > 0 && pool.reserveUsd! < THIN_USD) flags.push('thin');
  return flags;
}

/** One pool's quote for selling or buying `sizeUsd` worth of the token at `referenceUsd`. */
export function quotePool(pool: Pool, side: Side, sizeUsd: number, referenceUsd: number): PoolQuote {
  const fee = poolFee(pool);
  const price = pool.priceUsd ?? 0;
  const vsMarket = price > 0 && referenceUsd > 0 ? price / referenceUsd - 1 : null;
  const flags = flagsFor(pool, vsMarket);
  const reserve = pool.reserveUsd ?? 0;
  const depth2Usd = depthAt(reserve, fee.fee, 0.02);
  if (flags.includes('no-price') || !(sizeUsd > 0)) {
    return { pool, fee, vsMarket, outUsd: 0, feeUsd: 0, impact: 0, cost: flags.includes('no-price') ? 1 : 0, depth2Usd, flags };
  }

  // Sell: the tokens worth sizeUsd at the market go in, valued at this pool's price.
  // Buy: sizeUsd goes in; the tokens that come out are valued back at the market price.
  const inUsd = side === 'sell' ? (sizeUsd / referenceUsd) * price : sizeUsd;
  const s = swap(reserve, fee.fee, inUsd);
  const outUsd = side === 'sell' ? s.outUsd : (s.outUsd / price) * referenceUsd;
  return { pool, fee, vsMarket, outUsd, feeUsd: s.feeUsd, impact: s.impact, cost: 1 - outUsd / sizeUsd, depth2Usd, flags };
}

/** Pools you can rank: a direct pair with a price that is not stale. */
export function rankable(q: PoolQuote): boolean {
  return !q.flags.some((f) => f === 'other-pair' || f === 'stale' || f === 'no-price');
}

export function quoteExits(pools: readonly Pool[], side: Side, sizeUsd: number, referenceUsd: number): ExitQuotes {
  const quotes = pools.map((p) => quotePool(p, side, sizeUsd, referenceUsd));
  const ranked = quotes.filter(rankable).sort((a, b) => a.cost - b.cost || (b.pool.reserveUsd ?? 0) - (a.pool.reserveUsd ?? 0));
  const excluded = quotes.filter((q) => !rankable(q)).sort((a, b) => (b.pool.reserveUsd ?? 0) - (a.pool.reserveUsd ?? 0));
  return { side, sizeUsd, referenceUsd, ranked, excluded };
}
