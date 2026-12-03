/**
 * Log-spaced price bins for cost bases. Long-tail tokens move by orders of magnitude, so equal
 * ratios (each bin ~x% wider than the last) group holders the way they think about price:
 * "bought around 2x from here", not "bought within $0.0001".
 */

export interface Bin {
  lo: number;
  hi: number;
  /** Geometric midpoint, the natural centre on a log axis. */
  mid: number;
  /** Tokens whose basis falls in [lo, hi). */
  amount: number;
  /** Sum of amount × basis, so a group's exact average can be recovered. */
  cost: number;
  holders: number;
}

export interface Priced {
  amount: number;
  avgBuyUsd: number | null;
}

export function logBins(lo: number, hi: number, count: number): Bin[] {
  if (!(lo > 0) || !(hi > lo) || !(count >= 1)) return [];
  const step = Math.log(hi / lo) / count;
  return Array.from({ length: count }, (_, i) => {
    const a = lo * Math.exp(step * i);
    const b = i === count - 1 ? hi : lo * Math.exp(step * (i + 1));
    return { lo: a, hi: b, mid: Math.sqrt(a * b), amount: 0, cost: 0, holders: 0 };
  });
}

/** Index of the bin holding `price`, or -1 outside [lo, hi]. The top edge belongs to the last bin. */
export function binIndex(bins: readonly Bin[], price: number): number {
  const first = bins[0];
  const last = bins[bins.length - 1];
  if (!first || !last || !(price >= first.lo) || price > last.hi) return -1;
  const i = Math.floor((Math.log(price / first.lo) / Math.log(last.hi / first.lo)) * bins.length);
  return Math.min(bins.length - 1, Math.max(0, i));
}

/** Buckets priced positions into `count` log bins over [lo, hi]. Positions outside are left out. */
export function costProfile(list: readonly Priced[], lo: number, hi: number, count: number): Bin[] {
  const bins = logBins(lo, hi, count);
  for (const p of list) {
    if (p.avgBuyUsd === null || !(p.amount > 0)) continue;
    const bin = bins[binIndex(bins, p.avgBuyUsd)];
    if (!bin) continue;
    bin.amount += p.amount;
    bin.cost += p.amount * p.avgBuyUsd;
    bin.holders++;
  }
  return bins;
}
