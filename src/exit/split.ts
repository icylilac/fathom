/**
 * Splitting one trade across several pools. Each pool's output flattens as more goes in, so
 * handing out the trade in small chunks, each to the pool that pays most for the next chunk,
 * lands within one chunk of the best split.
 *
 * Every extra pool is another swap in the route (more compute, more chance of failing), so legs
 * under `minShare` are folded back and at most `maxLegs` pools are used.
 */
import type { Pool } from '../cg/types.ts';
import { quotePool, type Side } from './quote.ts';

export interface Leg {
  pool: Pool;
  /** USD of the trade (at the market price) sent through this pool. */
  sizeUsd: number;
  share: number;
  outUsd: number;
}

export interface SplitPlan {
  legs: Leg[];
  outUsd: number;
  /** All-in cost of the whole split against the market price, as a fraction. */
  cost: number;
  /** What the split gains over the single best pool, in USD (never negative). */
  gainUsd: number;
}

export interface SplitOptions {
  /** Chunks the trade is cut into. Default 200. */
  steps?: number;
  /** Most pools in one split. Default 4. */
  maxLegs?: number;
  /** Legs below this share of the trade are dropped. Default 0.05. */
  minShare?: number;
}

function allocate(pools: readonly Pool[], side: Side, sizeUsd: number, referenceUsd: number, steps: number): number[] {
  const alloc = pools.map(() => 0);
  const out = pools.map(() => 0);
  const chunk = sizeUsd / steps;
  for (let s = 0; s < steps; s++) {
    let best = -1;
    let bestGain = -Infinity;
    let bestOut = 0;
    for (let i = 0; i < pools.length; i++) {
      const next = quotePool(pools[i]!, side, alloc[i]! + chunk, referenceUsd).outUsd;
      if (next - out[i]! > bestGain) {
        bestGain = next - out[i]!;
        best = i;
        bestOut = next;
      }
    }
    if (best < 0) break;
    alloc[best]! += chunk;
    out[best] = bestOut;
  }
  return alloc;
}

/** The best split of `sizeUsd` across `pools`, which should already be the rankable ones. */
export function splitTrade(pools: readonly Pool[], side: Side, sizeUsd: number, referenceUsd: number, opts: SplitOptions = {}): SplitPlan | null {
  const { steps = 200, maxLegs = 4, minShare = 0.05 } = opts;
  if (!pools.length || !(sizeUsd > 0) || !(referenceUsd > 0)) return null;

  // First pass over every pool, then again over the few that earned a real share.
  const first = allocate(pools, side, sizeUsd, referenceUsd, steps);
  const keep = pools
    .map((pool, i) => ({ pool, size: first[i]! }))
    .filter((x) => x.size / sizeUsd >= minShare)
    .sort((a, b) => b.size - a.size)
    .slice(0, maxLegs)
    .map((x) => x.pool);
  const chosen = keep.length ? keep : [pools[0]!];
  const sizes = allocate(chosen, side, sizeUsd, referenceUsd, steps);

  const legs: Leg[] = chosen
    .map((pool, i) => ({ pool, sizeUsd: sizes[i]!, share: sizes[i]! / sizeUsd, outUsd: quotePool(pool, side, sizes[i]!, referenceUsd).outUsd }))
    .filter((l) => l.sizeUsd > 0)
    .sort((a, b) => b.sizeUsd - a.sizeUsd);
  const outUsd = legs.reduce((s, l) => s + l.outUsd, 0);
  const single = Math.max(...pools.map((p) => quotePool(p, side, sizeUsd, referenceUsd).outUsd));
  return { legs, outUsd, cost: 1 - outUsd / sizeUsd, gainUsd: Math.max(0, outUsd - single) };
}
