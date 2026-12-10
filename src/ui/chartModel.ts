/**
 * Pure geometry for the token chart: which price range to show and where labels go.
 * Kept out of the component so it can be tested without a DOM.
 */
import type { Wall } from '../basis/walls.ts';
import type { Candle } from '../cg/types.ts';
import { padDomain } from './scale.ts';

export interface DomainInput {
  candles: readonly Candle[];
  priceUsd: number | null;
  waterlineUsd: number | null;
  walls: readonly Wall[];
  /** The connected wallet's average buy price, drawn as "you". */
  youUsd?: number | null;
}

/** Walls further than this multiple of the traded range are listed but not drawn, so they can't flatten the chart. */
export const MAX_WALL_REACH = 8;

export function priceDomain({ candles, priceUsd, waterlineUsd, walls, youUsd = null }: DomainInput): [number, number] | null {
  const traded = [...candles.flatMap((c) => [c.l, c.h]), ...(priceUsd !== null ? [priceUsd] : [])].filter((v) => v > 0);
  if (!traded.length && waterlineUsd === null) return null;
  const tLo = traded.length ? Math.min(...traded) : waterlineUsd!;
  const tHi = traded.length ? Math.max(...traded) : waterlineUsd!;
  const extra = [waterlineUsd, ...walls.map((w) => w.priceUsd)].filter((v): v is number => v !== null && v > 0 && v <= tHi * MAX_WALL_REACH);
  // Your price is drawn if it is within the same reach of the traded range, above or below it.
  if (youUsd !== null && youUsd > 0 && youUsd <= tHi * MAX_WALL_REACH && youUsd >= tLo / MAX_WALL_REACH) extra.push(youUsd);
  const lo = Math.min(tLo, ...extra);
  const hi = Math.max(tHi, ...extra);
  return padDomain([lo, hi]);
}

export function wallsInView(walls: readonly Wall[], domain: [number, number]): { shown: Wall[]; above: Wall[] } {
  return { shown: walls.filter((w) => w.priceUsd <= domain[1]), above: walls.filter((w) => w.priceUsd > domain[1]) };
}

/**
 * Nudges label positions (pixel y, any order) apart so none are closer than `gap`, staying
 * inside [top, bottom]. Returns positions in the input order.
 */
export function spreadLabels(ys: readonly number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < order.length; k++) {
    const prev = order[k - 1]!;
    const cur = order[k]!;
    if (cur.y - prev.y < gap) cur.y = prev.y + gap;
  }
  // If the stack ran off the bottom, push it back up.
  const last = order[order.length - 1];
  if (last && last.y > bottom) {
    last.y = bottom;
    for (let k = order.length - 2; k >= 0; k--) {
      const next = order[k + 1]!;
      const cur = order[k]!;
      if (next.y - cur.y < gap) cur.y = next.y - gap;
    }
  }
  const out: number[] = [];
  for (const { y, i } of order) out[i] = Math.max(top, y);
  return out;
}

/** Index of the sorted x position closest to `px`, or null for an empty list. */
export function nearestIndex(xs: readonly number[], px: number): number | null {
  if (!xs.length) return null;
  let lo = 0;
  let hi = xs.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid]! < px) lo = mid;
    else hi = mid;
  }
  return Math.abs(xs[lo]! - px) <= Math.abs(xs[hi]! - px) ? lo : hi;
}

/** A level the what-if handle snaps to when dragged close: the avg entry, a wall, your average. */
export interface SnapTarget {
  priceUsd: number;
  label: string;
}

/**
 * The price under a pointer at pixel `py`, kept inside the chart's domain, and pulled onto a snap
 * target when the pointer is within `within` pixels of it. `toPx` and `fromPx` are the y scale.
 */
export function dragPrice(
  py: number,
  toPx: (v: number) => number,
  fromPx: (px: number) => number,
  domain: [number, number],
  targets: readonly SnapTarget[] = [],
  within = 8,
): { priceUsd: number; snapped: SnapTarget | null } {
  const raw = Math.min(domain[1], Math.max(domain[0], fromPx(py)));
  let best: SnapTarget | null = null;
  let bestDist = within;
  for (const t of targets) {
    if (t.priceUsd < domain[0] || t.priceUsd > domain[1]) continue;
    const d = Math.abs(toPx(t.priceUsd) - py);
    if (d <= bestDist) {
      best = t;
      bestDist = d;
    }
  }
  return best ? { priceUsd: best.priceUsd, snapped: best } : { priceUsd: raw, snapped: null };
}

/** One keyboard step for the what-if handle: 1% a press, 10% with Shift, kept inside the domain. */
export function nudgePrice(priceUsd: number, dir: 1 | -1, big: boolean, domain: [number, number]): number {
  const step = big ? 0.1 : 0.01;
  const next = priceUsd * (dir > 0 ? 1 + step : 1 / (1 + step));
  return Math.min(domain[1], Math.max(domain[0], next));
}

export type ChartRange = '7d' | '30d';
export const CHART_RANGES: readonly ChartRange[] = ['7d', '30d'];

/** The candles inside the last 7 or 30 days, counted back from the newest one. */
export function candlesInRange(candles: readonly Candle[], range: ChartRange): Candle[] {
  const last = candles[candles.length - 1];
  if (!last) return [];
  const from = last.t - (range === '7d' ? 7 : 30) * 86400;
  return candles.filter((c) => c.t >= from);
}
