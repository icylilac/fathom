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
