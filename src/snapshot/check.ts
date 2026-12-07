/**
 * What the verify page can check about a snapshot, and what it can't.
 *
 * The chain proves who wrote the memo and when. It doesn't prove the numbers came from Fathom:
 * anyone can write "fathom/1 …" by hand. So the page checks what it can against independent
 * data, and says plainly what it couldn't:
 *
 *   timing      was it written within minutes of the analysis it claims, or much later?
 *   price       does the price in the memo match CoinGecko's candles at that time?
 *   since then  where the price went after, and which walls it reached.
 *
 * Pure, so every verdict is tested on numbers.
 */
import type { Candle } from '../cg/types.ts';
import type { Snapshot } from './payload.ts';

/** Written up to this long after the analysis counts as on time: signing takes a minute or two. */
export const ON_TIME_SEC = 15 * 60;
/** A takenAt this far after the block time means the browser's clock was off, or the memo was hand-made. */
export const CLOCK_SKEW_SEC = 2 * 60;
/** The memo's price may differ this much from the candle range around it and still match. */
export const PRICE_TOLERANCE = 0.05;
/** Candles this close to takenAt count as "at that time". */
export const PRICE_WINDOW_SEC = 30 * 60;

export type Timing = { kind: 'on-time'; delaySec: number } | { kind: 'late'; delaySec: number } | { kind: 'ahead'; aheadSec: number } | { kind: 'unknown' };

export function timing(takenAt: number, blockTime: number | null): Timing {
  if (blockTime === null) return { kind: 'unknown' };
  const d = blockTime - takenAt;
  if (d < -CLOCK_SKEW_SEC) return { kind: 'ahead', aheadSec: -d };
  if (d > ON_TIME_SEC) return { kind: 'late', delaySec: d };
  return { kind: 'on-time', delaySec: Math.max(0, d) };
}

export type PriceMatch =
  | { kind: 'match'; lowUsd: number; highUsd: number }
  /** `off` is how far outside the range: +0.2 is 20% above the high, −0.1 is 10% below the low. */
  | { kind: 'off'; lowUsd: number; highUsd: number; off: number }
  | { kind: 'unknown' };

/** Compares the memo's price with the low–high range of candles near takenAt. */
export function priceMatch(priceUsd: number | null, candles: readonly Candle[], takenAt: number, tolerance = PRICE_TOLERANCE): PriceMatch {
  if (priceUsd === null || !(priceUsd > 0)) return { kind: 'unknown' };
  const near = candles.filter((c) => Math.abs(c.t - takenAt) <= PRICE_WINDOW_SEC && c.l > 0 && c.h > 0);
  if (!near.length) return { kind: 'unknown' };
  const lowUsd = Math.min(...near.map((c) => c.l));
  const highUsd = Math.max(...near.map((c) => c.h));
  const off = priceUsd > highUsd ? priceUsd / highUsd - 1 : priceUsd < lowUsd ? priceUsd / lowUsd - 1 : 0;
  return Math.abs(off) <= tolerance ? { kind: 'match', lowUsd, highUsd } : { kind: 'off', lowUsd, highUsd, off };
}

export interface SinceThen {
  priceNowUsd: number | null;
  /** Price now over price then, minus 1. */
  change: number | null;
  /** Highest and lowest price since the snapshot, from candles. */
  highUsd: number | null;
  lowUsd: number | null;
  /** Whether the price has been back above the waterline since; null without the numbers. */
  touchedWaterline: boolean | null;
  /** The snapshot's walls, each with whether the price has reached it since. */
  walls: { priceUsd: number; sharePct: number; reached: boolean }[];
}

/** Where the price went after the snapshot. Candles must cover the time since; ones before it are ignored. */
export function sinceThen(s: Snapshot, priceNowUsd: number | null, candles: readonly Candle[]): SinceThen {
  // A candle that opened just before takenAt still holds prices after it.
  const after = candles.filter((c) => c.t >= s.takenAt - 3600 && c.h > 0);
  const highs = after.map((c) => c.h).concat(priceNowUsd && priceNowUsd > 0 ? [priceNowUsd] : []);
  const lows = after.map((c) => c.l).concat(priceNowUsd && priceNowUsd > 0 ? [priceNowUsd] : []);
  const highUsd = highs.length ? Math.max(...highs) : null;
  const lowUsd = lows.length ? Math.min(...lows) : null;
  return {
    priceNowUsd,
    change: priceNowUsd !== null && s.priceUsd !== null && s.priceUsd > 0 ? priceNowUsd / s.priceUsd - 1 : null,
    highUsd,
    lowUsd,
    touchedWaterline: highUsd === null || s.waterlineUsd === null ? null : highUsd >= s.waterlineUsd,
    walls: s.walls.map((w) => ({ ...w, reached: highUsd !== null && highUsd >= w.priceUsd })),
  };
}
