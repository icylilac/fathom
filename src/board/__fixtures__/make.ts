/** Builders for board tests: a trending token and an analysis run on a hand-made book. */
import type { Analysis } from '../../analysis/load.ts';
import { holder } from '../../basis/__fixtures__/make.ts';
import { buildBook } from '../../basis/book.ts';
import type { TrendingToken } from '../trending.ts';

export function trending(mint: string, extra: Partial<TrendingToken> = {}): TrendingToken {
  return {
    rank: 1,
    mint,
    symbol: mint.toUpperCase(),
    name: mint,
    image: null,
    pool: { address: `pool-${mint}`, name: `${mint} / SOL`, dex: 'pumpswap', createdAt: null, reserveUsd: 50_000 },
    priceUsd: 1,
    fdvUsd: 1_000_000,
    marketCapUsd: null,
    change: { h1: 1, h6: 2, h24: 3 },
    volume24hUsd: 100_000,
    trades24h: 1_000,
    ...extra,
  };
}

/** An analysis whose holders bought at the given prices, `amount` tokens each, out of `supply`. */
export function analysis(priceUsd: number, buys: Array<[amount: number, avgBuyUsd: number]>, supply = 1_000): Analysis {
  const holders = buys.map(([amount, avg], i) => holder(`w${i}`, amount, avg, { rank: i + 1 }));
  const book = buildBook({ trades: [], holders, traders: null, priceUsd, totalSupply: supply });
  return {
    ...book,
    token: {
      address: 'mint',
      name: 'Token',
      symbol: 'TKN',
      decimals: 6,
      image: null,
      priceUsd,
      fdvUsd: null,
      marketCapUsd: null,
      totalSupply: supply,
      volume24hUsd: null,
      liquidityUsd: null,
    },
    candles: [],
    tape: { trades: 0, pages: 1, truncated: false, from: 0, to: 1, oldest: null, newest: null, minTradeUsd: 10 },
    sources: { holders: holders.length, traders: null },
    holders,
    traders: null,
    trades: [],
    calls: 8,
  };
}
