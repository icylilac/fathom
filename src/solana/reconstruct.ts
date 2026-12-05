/**
 * Rebuilds a wallet's cost basis in one token from its own transactions, with the same
 * average-cost replay the trade tape uses, and says how much of today's balance it explains.
 */
import { replayTape } from '../basis/ledger.ts';
import { fillsToTrades, priceFill, toFill, type Fill, type PriceHistory, type PriceSource } from './fills.ts';
import type { WalletHistory } from './history.ts';

export interface Reconstruction {
  /** Priced fills, oldest first. */
  fills: Fill[];
  avgBuyUsd: number | null;
  realizedUsd: number;
  /** Tokens the replay accounts for (bought and still held). */
  heldSeen: number;
  /** Share of the current balance those tokens make up (0–1). */
  explained: number;
  /** Share of the tokens bought that each price source priced (0–1). */
  pricedBy: Record<PriceSource, number>;
  /** Tokens received that couldn't be priced at all. */
  unpricedBuys: number;
  /** Time of the oldest buy we saw, in ms. */
  firstBuy: number | null;
  /** The history reached the start of the position and explains the whole balance. */
  complete: boolean;
}

/** At or above this share of the balance explained, a reconstruction that reached the start counts as complete. */
export const COMPLETE_SHARE = 0.95;

export function reconstruct(history: Pick<WalletHistory, 'changes' | 'reachedStart'>, prices: PriceHistory, wallet: string, balance: number): Reconstruction {
  const fills = history.changes
    .map(toFill)
    .filter((f): f is Fill => f !== null)
    .map((f) => priceFill(f, prices))
    .sort((a, b) => a.time - b.time);

  const pos = replayTape(fillsToTrades(fills, wallet)).get(wallet);
  const heldSeen = pos?.amount ?? 0;
  const explained = balance > 0 ? Math.min(1, heldSeen / balance) : 0;

  const bought: Record<PriceSource, number> = { usd: 0, sol: 0, market: 0 };
  let total = 0;
  let unpricedBuys = 0;
  let firstBuy: number | null = null;
  for (const f of fills) {
    if (f.side !== 'buy') continue;
    total += f.amount;
    if (f.priceSource) bought[f.priceSource] += f.amount;
    else unpricedBuys += f.amount;
    firstBuy ??= f.time;
  }
  const share = (n: number) => (total > 0 ? n / total : 0);

  return {
    fills,
    avgBuyUsd: pos?.avgBuyUsd ?? null,
    realizedUsd: pos?.realizedUsd ?? 0,
    heldSeen,
    explained,
    pricedBy: { usd: share(bought.usd), sol: share(bought.sol), market: share(bought.market) },
    unpricedBuys,
    firstBuy,
    complete: history.reachedStart && explained >= COMPLETE_SHARE,
  };
}
