/**
 * How much a swap gets out of one pool, estimated from its reserves.
 *
 * CoinGecko gives a pool's total reserves in USD, not its curve, so every pool is modelled as
 * constant product (x·y = k) with half its reserves on each side. Values are in USD at the pool's
 * own prices, so the model works the same whichever token is base or quote.
 *
 * For a constant-product pool this is exact up to rounding. Concentrated and bin pools put their
 * liquidity near the price, so for small sizes they are usually deeper than this says, and once a
 * swap walks out of the active range they can be much shallower. Treat it as an estimate.
 */

export interface Swap {
  /** USD value going in, at the pool's price. */
  inUsd: number;
  /** USD value coming out, at the pool's price, after the fee and price impact. */
  outUsd: number;
  feeUsd: number;
  /** Loss to price impact alone, as a fraction of the input after the fee (0.02 = 2%). */
  impact: number;
}

/** USD on each side of a pool with `reserveUsd` in total. */
export function sideUsd(reserveUsd: number): number {
  return reserveUsd > 0 ? reserveUsd / 2 : 0;
}

/** Swaps `inUsd` into a constant-product pool with `reserveUsd` in total, paying `fee` on the input. */
export function swap(reserveUsd: number, fee: number, inUsd: number): Swap {
  const r = sideUsd(reserveUsd);
  if (!(inUsd > 0) || !(r > 0)) return { inUsd: Math.max(0, inUsd), outUsd: 0, feeUsd: 0, impact: inUsd > 0 ? 1 : 0 };
  const feeUsd = inUsd * fee;
  const net = inUsd - feeUsd;
  const outUsd = (r * net) / (r + net);
  return { inUsd, outUsd, feeUsd, impact: 1 - outUsd / net };
}

/** The input (before fees) a pool takes before price impact reaches `impact`, e.g. 0.02 for 2%. */
export function depthAt(reserveUsd: number, fee: number, impact: number): number {
  const r = sideUsd(reserveUsd);
  if (!(r > 0) || !(impact > 0) || impact >= 1) return 0;
  // impact = net / (r + net)  =>  net = r · impact / (1 − impact)
  return (r * impact) / (1 - impact) / (1 - fee);
}
