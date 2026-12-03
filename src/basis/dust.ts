/**
 * Dust: positions too small to matter. Thousands of airdrop and bot wallets hold a few cents
 * each; leaving them in adds noise to the wall detection and nothing to the waterline.
 */
import type { Position } from './types.ts';

export interface DustOptions {
  /** Positions worth less than this at the current price are dust. Default $1. */
  minUsd?: number;
  /** Positions smaller than this share of supply are dust when the price is unknown. Default 1e-7. */
  minSupplyShare?: number;
}

export function isDust(p: Position, priceUsd: number | null, totalSupply: number | null, opts: DustOptions = {}): boolean {
  const { minUsd = 1, minSupplyShare = 1e-7 } = opts;
  if (!(p.amount > 0)) return true;
  if (priceUsd !== null && priceUsd > 0) return p.amount * priceUsd < minUsd;
  if (totalSupply !== null && totalSupply > 0) return p.amount / totalSupply < minSupplyShare;
  return false;
}

export function dropDust(list: readonly Position[], priceUsd: number | null, totalSupply: number | null, opts?: DustOptions): Position[] {
  return list.filter((p) => !isDust(p, priceUsd, totalSupply, opts));
}
