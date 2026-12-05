import { describe, expect, it } from 'vitest';
import { basisRank, overhead } from './stand.ts';
import type { Position } from './types.ts';

const pos = (wallet: string, amount: number, avgBuyUsd: number | null): Position => ({
  wallet,
  amount,
  amountSource: 'holder',
  avgBuyUsd,
  basisSource: avgBuyUsd === null ? null : 'holder',
  label: null,
});

// 100 tokens at $1, 300 at $2, 600 at $4, plus an unpriced pool.
const book = [pos('A', 100, 1), pos('B', 300, 2), pos('C', 600, 4), pos('POOL', 5000, null)];

describe('basisRank', () => {
  it('weights by supply, not by wallet count', () => {
    const r = basisRank(book, 1.5, 'ME')!;
    expect(r.boughtLowerThan).toBeCloseTo(90);
    expect(r.boughtHigherThan).toBeCloseTo(10);
    expect(r.wallets).toBe(3);
    expect(r.pricedAmount).toBe(1000);
  });

  it('splits ties down the middle', () => {
    expect(basisRank(book, 2, 'ME')!.boughtLowerThan).toBeCloseTo(60 + 15);
  });

  it('puts the cheapest and dearest buyers at the ends', () => {
    expect(basisRank(book, 0.5, 'ME')!.boughtLowerThan).toBe(100);
    expect(basisRank(book, 10, 'ME')!.boughtLowerThan).toBe(0);
  });

  it('leaves you out of your own comparison', () => {
    const r = basisRank([...book, pos('ME', 9000, 0.1)], 0.1, 'ME')!;
    expect(r.boughtLowerThan).toBe(100);
    expect(r.pricedAmount).toBe(1000);
  });

  it('returns null when nobody else is priced', () => {
    expect(basisRank([pos('POOL', 5, null), pos('ME', 5, 1)], 1, 'ME')).toBeNull();
  });
});

describe('overhead', () => {
  it('counts holders who break even between the price and you', () => {
    // Price $1.5, you at $5: B ($2) and C ($4) get out first.
    expect(overhead(book, 1.5, 5, 'ME')).toEqual({ amount: 900, wallets: 2, pctOfPriced: 90 });
    expect(overhead(book, 1.5, 3, 'ME')).toEqual({ amount: 300, wallets: 1, pctOfPriced: 30 });
  });

  it('is empty when you are above water', () => {
    expect(overhead(book, 3, 2.5, 'ME').amount).toBe(0);
  });
});
