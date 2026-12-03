/**
 * Breakeven walls: price levels above the current price where a large share of the underwater
 * supply would get back to even. Holders who are down tend to sell as soon as they are made
 * whole, so these levels act like resistance.
 *
 * Method: bucket the underwater cost bases into log bins between the current price and the
 * highest basis, smooth with a [1, 2, 1] kernel so one bin edge can't split a cluster in two,
 * and take the local peaks. Each wall spans its peak bin and the two neighbours; its price is
 * the exact supply-weighted average basis inside that span. A peak only counts if it stands
 * out from an even spread (prominence) and holds enough of the underwater supply (minShare).
 */
import { costProfile, type Priced } from './bins.ts';

export interface Wall {
  /** Supply-weighted average basis inside the wall: where these holders break even. */
  priceUsd: number;
  lo: number;
  hi: number;
  amount: number;
  holders: number;
  /** Share of the underwater supply in this wall (0–1). */
  share: number;
  /** Percent of total supply in this wall (0–100), or null without a supply. */
  supplyPct: number | null;
  /** Relative to the strongest wall (0–1]. */
  strength: number;
  /** How far above the current price: 0.5 means +50%. */
  distance: number;
}

export interface WallOptions {
  /** Log bins between the price and the top of the range. Default 40. */
  bins?: number;
  /** Ignore bases more than this many times the current price (stale or bad data). Default 100. */
  maxMultiple?: number;
  /** Minimum share of the underwater supply for a wall. Default 0.05. */
  minShare?: number;
  /** A peak must be this many times the mean bin to count, so an even spread has no walls. Default 1.5. */
  prominence?: number;
  /** At most this many walls, strongest kept. Default 5. */
  maxWalls?: number;
}

export function findWalls(list: readonly Priced[], priceUsd: number | null, totalSupply: number | null, opts: WallOptions = {}): Wall[] {
  const { bins: count = 40, maxMultiple = 100, minShare = 0.05, prominence = 1.5, maxWalls = 5 } = opts;
  if (priceUsd === null || !(priceUsd > 0)) return [];

  const under = list.filter((p) => p.avgBuyUsd !== null && p.avgBuyUsd > priceUsd && p.amount > 0);
  const total = under.reduce((s, p) => s + p.amount, 0);
  if (total <= 0) return [];

  const top = Math.min(Math.max(...under.map((p) => p.avgBuyUsd!)), priceUsd * maxMultiple);
  const hi = Math.max(top, priceUsd * 1.01);
  const bins = costProfile(under, priceUsd, hi, count);
  const a = bins.map((b) => b.amount);
  const at = (i: number) => a[i] ?? 0;
  const smooth = a.map((_, i) => (at(i - 1) + 2 * at(i) + at(i + 1)) / 4);
  const mean = smooth.reduce((s, v) => s + v, 0) / smooth.length;

  const peaks = smooth
    .map((v, i) => ({ i, v }))
    .filter(({ i, v }) => v > 0 && v >= (smooth[i - 1] ?? -1) && v > (smooth[i + 1] ?? -1) && v >= prominence * mean)
    .sort((x, y) => y.v - x.v);

  const taken: Array<[number, number]> = [];
  const walls: Wall[] = [];
  for (const { i } of peaks) {
    const from = Math.max(0, i - 1);
    const to = Math.min(bins.length - 1, i + 1);
    if (taken.some(([f, t]) => from <= t && to >= f)) continue;
    taken.push([from, to]);
    const span = bins.slice(from, to + 1);
    const amount = span.reduce((s, b) => s + b.amount, 0);
    if (amount / total < minShare) continue;
    const cost = span.reduce((s, b) => s + b.cost, 0);
    const price = cost / amount;
    walls.push({
      priceUsd: price,
      lo: span[0]!.lo,
      hi: span[span.length - 1]!.hi,
      amount,
      holders: span.reduce((s, b) => s + b.holders, 0),
      share: amount / total,
      supplyPct: totalSupply && totalSupply > 0 ? (amount / totalSupply) * 100 : null,
      strength: 0,
      distance: price / priceUsd - 1,
    });
  }

  const kept = walls.sort((x, y) => y.amount - x.amount).slice(0, maxWalls);
  const strongest = kept[0]?.amount ?? 1;
  return kept.map((w) => ({ ...w, strength: w.amount / strongest })).sort((x, y) => x.priceUsd - y.priceUsd);
}
