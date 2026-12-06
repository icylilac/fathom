import { describe, expect, it } from 'vitest';
import type { Pool } from '../cg/types.ts';
import { quotePool } from './quote.ts';
import { splitTrade } from './split.ts';

const SOL = 'So11111111111111111111111111111111111111112';

function pool(address: string, reserveUsd: number, over: Partial<Pool> = {}): Pool {
  return {
    address,
    name: 'TOK / SOL',
    dex: 'raydium',
    dexName: 'Raydium',
    side: 'base',
    priceUsd: 1,
    pair: { address: SOL, symbol: 'SOL', priceUsd: 150 },
    reserveUsd,
    volume24hUsd: 100_000,
    trades24h: 1_000,
    createdAt: null,
    ...over,
  };
}

describe('splitTrade', () => {
  it('splits evenly between two identical pools', () => {
    const plan = splitTrade([pool('a', 200_000), pool('b', 200_000)], 'sell', 20_000, 1)!;
    expect(plan.legs).toHaveLength(2);
    expect(plan.legs[0]!.share).toBeCloseTo(0.5, 2);
    expect(plan.gainUsd).toBeGreaterThan(0);
  });

  it('splits in proportion to depth for constant-product pools at the same price', () => {
    const plan = splitTrade([pool('small', 100_000), pool('big', 300_000)], 'sell', 40_000, 1)!;
    expect(plan.legs[0]!.pool.address).toBe('big');
    expect(plan.legs[0]!.share).toBeCloseTo(0.75, 1);
  });

  it('beats or matches every single pool', () => {
    const pools = [pool('a', 500_000), pool('b', 80_000, { priceUsd: 1.01 }), pool('c', 30_000, { priceUsd: 0.99 })];
    for (const side of ['sell', 'buy'] as const) {
      const plan = splitTrade(pools, side, 25_000, 1)!;
      for (const p of pools) expect(plan.outUsd).toBeGreaterThanOrEqual(quotePool(p, side, 25_000, 1).outUsd - 1e-6);
      expect(plan.legs.reduce((s, l) => s + l.share, 0)).toBeCloseTo(1, 10);
    }
  });

  it('keeps a small trade in one pool', () => {
    const plan = splitTrade([pool('a', 5_000_000), pool('b', 50_000)], 'sell', 50, 1)!;
    expect(plan.legs.map((l) => l.pool.address)).toEqual(['a']);
    expect(plan.gainUsd).toBe(0);
  });

  it('uses at most maxLegs pools', () => {
    const pools = Array.from({ length: 8 }, (_, i) => pool(`p${i}`, 100_000));
    expect(splitTrade(pools, 'sell', 100_000, 1, { maxLegs: 3 })!.legs).toHaveLength(3);
  });

  it('has nothing to split without pools, size or price', () => {
    expect(splitTrade([], 'sell', 100, 1)).toBeNull();
    expect(splitTrade([pool('a', 1_000)], 'sell', 0, 1)).toBeNull();
    expect(splitTrade([pool('a', 1_000)], 'sell', 100, 0)).toBeNull();
  });
});
