import { describe, expect, it } from 'vitest';
import pools from '../cg/__fixtures__/pools.json';
import { parsePools } from '../cg/parse.ts';
import type { Pool } from '../cg/types.ts';
import { flagsFor, quoteExits, quotePool, rankable } from './quote.ts';

const SOL = 'So11111111111111111111111111111111111111112';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

function pool(over: Partial<Pool> = {}): Pool {
  return {
    address: 'P1',
    name: 'TOK / SOL',
    dex: 'raydium',
    dexName: 'Raydium',
    side: 'base',
    priceUsd: 1,
    pair: { address: SOL, symbol: 'SOL', priceUsd: 150 },
    reserveUsd: 2_000_000,
    volume24hUsd: 500_000,
    trades24h: 5_000,
    createdAt: null,
    ...over,
  };
}

describe('quotePool', () => {
  it('sells at the pool price, less the fee and the impact', () => {
    const q = quotePool(pool(), 'sell', 10_000, 1);
    const net = 10_000 * (1 - 0.0025);
    expect(q.outUsd).toBeCloseTo((1_000_000 * net) / (1_000_000 + net), 6);
    expect(q.feeUsd).toBeCloseTo(25, 10);
    expect(q.cost).toBeCloseTo(1 - q.outUsd / 10_000, 12);
    expect(q.vsMarket).toBe(0);
  });

  it('pays more for selling into a pool priced above the market', () => {
    const above = quotePool(pool({ priceUsd: 1.02 }), 'sell', 1_000, 1);
    const at = quotePool(pool(), 'sell', 1_000, 1);
    expect(above.vsMarket).toBeCloseTo(0.02, 12);
    expect(above.outUsd).toBeGreaterThan(at.outUsd);
    expect(above.cost).toBeLessThan(0);
  });

  it('gives fewer tokens when buying from a pool priced above the market', () => {
    const above = quotePool(pool({ priceUsd: 1.02 }), 'buy', 1_000, 1);
    const at = quotePool(pool(), 'buy', 1_000, 1);
    expect(above.outUsd).toBeLessThan(at.outUsd);
    expect(above.cost).toBeGreaterThan(at.cost);
  });

  it('reports the depth to 2% impact', () => {
    expect(quotePool(pool(), 'sell', 1, 1).depth2Usd).toBeCloseTo((1_000_000 * 0.02) / 0.98 / (1 - 0.0025), 4);
  });

  it('costs everything in a pool with no price', () => {
    const q = quotePool(pool({ priceUsd: null }), 'sell', 1_000, 1);
    expect(q.flags).toContain('no-price');
    expect(q).toMatchObject({ outUsd: 0, cost: 1 });
  });
});

describe('flagsFor', () => {
  it('flags pairs with another long-tail token', () => {
    expect(flagsFor(pool({ pair: { address: 'MEME', symbol: 'MEME', priceUsd: 0.1 } }), 0)).toContain('other-pair');
    expect(flagsFor(pool({ pair: { address: USDC, symbol: 'USDC', priceUsd: 1 } }), 0)).toEqual([]);
  });

  it('flags a quiet pool far from the market as stale, but not a busy one', () => {
    expect(flagsFor(pool({ volume24hUsd: 200, trades24h: 4 }), 0.08)).toContain('stale');
    expect(flagsFor(pool(), 0.08)).not.toContain('stale');
    expect(flagsFor(pool({ volume24hUsd: 200, trades24h: 4 }), 0.01)).not.toContain('stale');
  });

  it('flags thin pools', () => {
    expect(flagsFor(pool({ reserveUsd: 3_000 }), 0)).toEqual(['thin']);
  });
});

describe('quoteExits', () => {
  it('ranks direct pools by cost and keeps the rest aside', () => {
    const deep = pool({ address: 'deep', reserveUsd: 5_000_000 });
    const shallow = pool({ address: 'shallow', reserveUsd: 50_000 });
    const meme = pool({ address: 'meme', pair: { address: 'MEME', symbol: 'MEME', priceUsd: 0.1 } });
    const q = quoteExits([shallow, meme, deep], 'sell', 10_000, 1);
    expect(q.ranked.map((x) => x.pool.address)).toEqual(['deep', 'shallow']);
    expect(q.excluded.map((x) => x.pool.address)).toEqual(['meme']);
    expect(q.ranked.every(rankable)).toBe(true);
  });

  it('ranks the live BONK pools and leaves out the meme pairs', () => {
    const list = parsePools(pools, 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
    const q = quoteExits(list, 'sell', 1_000, 0.00000177);
    expect(q.ranked.length + q.excluded.length).toBe(20);
    expect(q.ranked.every((x) => ['SOL', 'USDC'].includes(x.pool.pair.symbol))).toBe(true);
    expect(q.excluded.filter((x) => x.flags.includes('other-pair'))).toHaveLength(5);
    for (let i = 1; i < q.ranked.length; i++) expect(q.ranked[i]!.cost).toBeGreaterThanOrEqual(q.ranked[i - 1]!.cost);
  });
});
