/** Small builders for engine tests. Timestamps tick forward so input order is time order. */
import type { Holder, Trade, Trader } from '../../cg/types.ts';

let clock = 0;

export function trade(wallet: string, side: 'buy' | 'sell', amount: number, priceUsd: number, extra: Partial<Trade> = {}): Trade {
  clock++;
  return {
    timestamp: clock * 1000,
    txHash: `tx${clock}`,
    wallet,
    side,
    amount,
    priceUsd,
    valueUsd: amount * priceUsd,
    pool: 'P',
    dex: 'd',
    anomalous: false,
    ...extra,
  };
}

export function holder(address: string, amount: number, avgBuyUsd: number | null, extra: Partial<Holder> = {}): Holder {
  return { rank: 1, address, label: null, amount, pct: 0, valueUsd: null, avgBuyUsd, unrealizedPnlUsd: null, realizedPnlUsd: null, ...extra };
}

export function trader(address: string, avgBuyUsd: number | null, balance: number | null, extra: Partial<Trader> = {}): Trader {
  return {
    address,
    avgBuyUsd,
    avgSellUsd: null,
    balance,
    boughtAmount: 0,
    soldAmount: 0,
    boughtUsd: 0,
    soldUsd: 0,
    realizedPnlUsd: null,
    unrealizedPnlUsd: null,
    ...extra,
  };
}
