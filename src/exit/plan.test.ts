import { describe, expect, it } from 'vitest';
import pools from '../cg/__fixtures__/pools.json';
import { parsePools } from '../cg/parse.ts';
import type { Pool } from '../cg/types.ts';
import { planExit, referencePrice } from './plan.ts';

const SOL = 'So11111111111111111111111111111111111111112';
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const list = parsePools(pools, BONK);

function pool(priceUsd: number, reserveUsd: number, pair = SOL): Pool {
  return {
    address: `p${priceUsd}`,
    name: 'TOK / SOL',
    dex: 'raydium',
    dexName: 'Raydium',
    side: 'base',
    priceUsd,
    pair: { address: pair, symbol: 'X', priceUsd: 1 },
    reserveUsd,
    volume24hUsd: 1e5,
    trades24h: 1e3,
    createdAt: null,
  };
}

describe('referencePrice', () => {
  it("uses CoinGecko's token price when there is one", () => {
    expect(referencePrice([pool(2, 100)], 1.5)).toBe(1.5);
  });

  it('falls back to the reserve-weighted median of direct pools', () => {
    expect(referencePrice([pool(1, 100), pool(2, 1_000), pool(3, 100)], null)).toBe(2);
    expect(referencePrice([pool(1, 100), pool(9, 10_000, 'MEME')], null)).toBe(1);
    expect(referencePrice([], null)).toBeNull();
  });
});

describe('planExit', () => {
  it('picks the cheapest pool and a split for a live BONK sell', () => {
    const plan = planExit(list, 'sell', 25_000, 0.00000177)!;
    expect(plan.best).toBe(plan.ranked[0]);
    expect(plan.split!.outUsd).toBeGreaterThanOrEqual(plan.best!.outUsd);
    expect(plan.directReserveUsd).toBeGreaterThan(500_000);
    expect(plan.directReserveUsd).toBeLessThan(list.reduce((s, p) => s + (p.reserveUsd ?? 0), 0));
  });

  it('has no plan without a price, and no best pool without a direct one', () => {
    expect(planExit([], 'sell', 100, null)).toBeNull();
    const plan = planExit([pool(1, 1e5, 'MEME')], 'sell', 100, 1)!;
    expect(plan.best).toBeNull();
    expect(plan.split).toBeNull();
    expect(plan.excluded).toHaveLength(1);
  });
});
