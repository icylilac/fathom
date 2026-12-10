/**
 * "What if the price were here?": the token view's numbers worked out at a price the reader
 * drags to on the chart. Pure, so the arithmetic behind the readout is tested without a DOM.
 */
import type { Position } from '../basis/types.ts';

/** Percent (0–100) of the priced supply whose holders paid more than `priceUsd`, or null when nothing is priced. */
export function underwaterAt(positions: readonly Position[], priceUsd: number): number | null {
  let amount = 0;
  let under = 0;
  for (const p of positions) {
    if (p.avgBuyUsd === null || !(p.amount > 0)) continue;
    amount += p.amount;
    if (p.avgBuyUsd > priceUsd) under += p.amount;
  }
  return amount > 0 ? (under / amount) * 100 : null;
}

export interface WallLike {
  priceUsd: number;
  /** Share of today's underwater supply in this wall (0–1). */
  share: number;
}

export interface WallsPassed<W extends WallLike> {
  /** Walls between today's price and the target: a rally to the target has to get through them. */
  crossed: W[];
  /** Walls still above the target. */
  left: W[];
  /** Share of today's underwater supply sitting in the crossed walls (0–1). */
  crossedShare: number;
}

/** Splits the walls into those a move from `fromUsd` to `toUsd` passes through, and those still ahead. */
export function wallsPassed<W extends WallLike>(walls: readonly W[], fromUsd: number, toUsd: number): WallsPassed<W> {
  const up = toUsd > fromUsd;
  const crossed = up ? walls.filter((w) => w.priceUsd > fromUsd && w.priceUsd <= toUsd) : [];
  const left = walls.filter((w) => w.priceUsd > Math.max(fromUsd, toUsd));
  return { crossed, left, crossedShare: crossed.reduce((s, w) => s + w.share, 0) };
}
