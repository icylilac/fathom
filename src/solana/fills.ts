/**
 * Turns a wallet's balance changes into priced buys and sells, ready for the same average-cost
 * replay the trade tape uses.
 *
 * Price, best first:
 *   1. The dollar side of the same transaction (USDC or USDT out for a buy, in for a sell).
 *   2. The SOL side, converted at SOL's price that day.
 *   3. The token's market price at the time, from CoinGecko candles. This is how tokens that
 *      arrived by transfer are valued: at what they were worth when they came in.
 * Tokens that left without a quote (a transfer, or a swap into something we don't price) reduce
 * the position at average cost but realize nothing.
 */
import type { Candle, Trade } from '../cg/types.ts';
import type { TxChange } from './parse.ts';

export type PriceSource = 'usd' | 'sol' | 'market';

export interface Fill {
  signature: string;
  /** Milliseconds. */
  time: number;
  side: 'buy' | 'sell';
  amount: number;
  /** What the wallet paid or got in the same transaction, or null when nothing came back. */
  quote: 'usd' | 'sol' | null;
  quoteAmount: number | null;
  priceUsd: number | null;
  priceSource: PriceSource | null;
}

/** Below these, a SOL or dollar change is fees, tips or rent dust, not the other side of a swap. */
export const MIN_SOL = 0.001;
export const MIN_USD = 0.01;
/** A quoted price this many times off the market candle is a multi-hop or a misread; use the market. */
export const MAX_QUOTE_DEVIATION = 10;

/** One transaction's effect as a fill, or null when the token balance didn't move or it failed. */
export function toFill(c: TxChange): Fill | null {
  const delta = c.tokenAfter - c.tokenBefore;
  if (c.failed || c.time === null || !(Math.abs(delta) > 1e-12)) return null;
  const side = delta > 0 ? 'buy' : 'sell';
  const sign = side === 'buy' ? -1 : 1;
  let quote: Fill['quote'] = null;
  let quoteAmount: number | null = null;
  if (sign * c.usd >= MIN_USD) {
    quote = 'usd';
    quoteAmount = Math.abs(c.usd);
  } else if (sign * c.sol >= MIN_SOL) {
    quote = 'sol';
    quoteAmount = Math.abs(c.sol);
  }
  return { signature: c.signature, time: c.time, side, amount: Math.abs(delta), quote, quoteAmount, priceUsd: null, priceSource: null };
}

/**
 * Typical price, (high + low + close) / 3, of the candle covering `ms`, or null outside the
 * candles. Candle times are unix seconds at the candle's open, oldest first or newest first.
 */
export function priceAt(candles: readonly Candle[], ms: number): number | null {
  if (!candles.length) return null;
  const sorted = candles[0]!.t <= candles[candles.length - 1]!.t ? candles : [...candles].reverse();
  const step = sorted.length > 1 ? sorted[1]!.t - sorted[0]!.t : 86400;
  const t = ms / 1000;
  if (t < sorted[0]!.t || t >= sorted[sorted.length - 1]!.t + step) return null;
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (sorted[mid]!.t <= t) lo = mid;
    else hi = mid - 1;
  }
  const c = sorted[lo]!;
  const p = (c.h + c.l + c.c) / 3;
  return p > 0 ? p : null;
}

export interface PriceHistory {
  /** The token's own USD candles. */
  token: readonly Candle[];
  /** SOL's USD candles, for SOL-quoted swaps. */
  sol: readonly Candle[];
}

export function priceFill(f: Fill, history: PriceHistory): Fill {
  const market = priceAt(history.token, f.time);
  let quoted: number | null = null;
  let source: PriceSource | null = null;
  if (f.quote === 'usd' && f.quoteAmount !== null) {
    quoted = f.quoteAmount / f.amount;
    source = 'usd';
  } else if (f.quote === 'sol' && f.quoteAmount !== null) {
    const sol = priceAt(history.sol, f.time);
    if (sol !== null) {
      quoted = (f.quoteAmount * sol) / f.amount;
      source = 'sol';
    }
  }
  const sane = quoted !== null && (market === null || (quoted / market < MAX_QUOTE_DEVIATION && market / quoted < MAX_QUOTE_DEVIATION));
  if (sane) return { ...f, priceUsd: quoted, priceSource: source };
  return { ...f, priceUsd: market, priceSource: market !== null ? 'market' : null };
}

/**
 * Fills as tape trades for `replayTape`. A buy we can't price is left out (it shows up as unseen
 * inventory when it is sold). A sell without a quote is a transfer: it reduces the position but
 * books no profit or loss.
 */
export function fillsToTrades(fills: readonly Fill[], wallet: string): Trade[] {
  const out: Trade[] = [];
  for (const f of fills) {
    if (f.side === 'buy' && f.priceUsd === null) continue;
    const transfer = f.side === 'sell' && (f.quote === null || f.priceSource === 'market' || f.priceUsd === null);
    const priceUsd = f.priceUsd ?? 0;
    out.push({
      timestamp: f.time,
      txHash: f.signature,
      wallet,
      side: f.side,
      amount: f.amount,
      priceUsd,
      valueUsd: f.amount * priceUsd,
      pool: '',
      dex: '',
      anomalous: false,
      transfer,
    });
  }
  return out;
}
