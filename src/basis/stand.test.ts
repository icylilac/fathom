import { describe, expect, it } from 'vitest';
import { trader } from './__fixtures__/make.ts';
import { basisRank, compareTraders, lastAt, median, overhead, pnl, wallsInWay, whereYouStand } from './stand.ts';
import type { Position } from './types.ts';
import type { Wall } from './walls.ts';

const wall = (priceUsd: number, amount: number, supplyPct: number | null = 1): Wall => ({
  priceUsd,
  lo: priceUsd * 0.9,
  hi: priceUsd * 1.1,
  amount,
  holders: 3,
  share: 0.2,
  supplyPct,
  strength: 1,
  distance: 0,
});

describe('pnl', () => {
  it('measures a position underwater', () => {
    const p = pnl(1000, 2, 1.5);
    expect(p).toMatchObject({ valueUsd: 1500, costUsd: 2000, unrealizedUsd: -500, underwater: true });
    expect(p.returnPct).toBeCloseTo(-0.25);
    expect(p.toBreakeven).toBeCloseTo(1 / 3);
  });

  it('has nothing to recover when in profit', () => {
    const p = pnl(10, 1, 3);
    expect(p.unrealizedUsd).toBe(20);
    expect(p.returnPct).toBeCloseTo(2);
    expect(p.toBreakeven).toBe(0);
    expect(p.underwater).toBe(false);
  });
});

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe('compareTraders', () => {
  const traders = [
    trader('T1', 1, null, { realizedPnlUsd: 5000, avgSellUsd: 3 }),
    trader('T2', 2, null, { realizedPnlUsd: 3000, avgSellUsd: 4 }),
    trader('T3', 4, null, { realizedPnlUsd: 1000, avgSellUsd: 6 }),
    trader('LOSER', 0.1, null, { realizedPnlUsd: -200 }),
    trader('NOPRICE', null, null, { realizedPnlUsd: 9000 }),
  ];

  it('compares you with the most profitable traders', () => {
    const c = compareTraders(traders, 1.5, 'ME')!;
    expect(c.count).toBe(3);
    expect(c.medianBasis).toBe(2);
    expect(c.medianSellUsd).toBe(4);
    expect(c.medianRealizedUsd).toBe(3000);
    expect(c.vsMedianBasis).toBeCloseTo(-0.25);
    expect(c.paidMorePct).toBeCloseTo(200 / 3);
  });

  it('keeps only the top N and leaves you out', () => {
    const c = compareTraders(traders, 1.5, 'T1', 1)!;
    expect(c.count).toBe(1);
    expect(c.medianBasis).toBe(2);
  });

  it('returns null without traders or winners', () => {
    expect(compareTraders(null, 1, 'ME')).toBeNull();
    expect(compareTraders([traders[3]!], 1, 'ME')).toBeNull();
  });
});

describe('wallsInWay', () => {
  const walls = [wall(1.2, 100), wall(1.8, 300, 2.5), wall(3, 50)];

  it('keeps the walls between the price and your breakeven', () => {
    const w = wallsInWay(walls, 1, 2);
    expect(w.walls.map((x) => x.priceUsd)).toEqual([1.2, 1.8]);
    expect(w.amount).toBe(400);
    expect(w.supplyPct).toBeCloseTo(3.5);
  });

  it('is empty when you are above water', () => {
    expect(wallsInWay(walls, 2, 1.5).walls).toEqual([]);
  });

  it('gives no supply share when a wall has none', () => {
    expect(wallsInWay([wall(1.5, 10, null)], 1, 2).supplyPct).toBeNull();
  });
});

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

describe('lastAt', () => {
  const candles = [
    { t: 100, o: 1, h: 2, l: 1, c: 2, v: 1 },
    { t: 200, o: 2, h: 4, l: 2, c: 3, v: 1 },
    { t: 300, o: 3, h: 3, l: 1.5, c: 1.5, v: 1 },
  ];

  it('finds the latest candle that traded through the price', () => {
    expect(lastAt(candles, 1.8)).toEqual({ t: 300, where: 'traded' });
    expect(lastAt(candles, 3.5)).toEqual({ t: 200, where: 'traded' });
    expect(lastAt(candles, 1.2)).toEqual({ t: 100, where: 'traded' });
  });

  it('says when the price is outside the chart', () => {
    expect(lastAt(candles, 0.5)).toEqual({ t: null, where: 'below' });
    expect(lastAt(candles, 9)).toEqual({ t: null, where: 'above' });
    expect(lastAt([], 1)).toEqual({ t: null, where: 'no-chart' });
  });
});

describe('whereYouStand', () => {
  it('puts a late buyer on the map with a known answer', () => {
    const s = whereYouStand({
      wallet: 'ME',
      amount: 50,
      basis: 3,
      priceUsd: 1.5,
      positions: [...book, pos('ME', 50, 3)],
      waterlineUsd: 3.1,
      walls: [wall(2, 300), wall(4, 600)],
      traders: [trader('T1', 1, null, { realizedPnlUsd: 100 })],
      candles: [{ t: 10, o: 3, h: 3.2, l: 2.8, c: 3, v: 1 }],
    });
    expect(s.pnl).toMatchObject({ valueUsd: 75, costUsd: 150, underwater: true });
    expect(s.rank!.boughtLowerThan).toBeCloseTo(60);
    expect(s.overhead).toMatchObject({ amount: 300, wallets: 1 });
    expect(s.inWay!.walls.map((w) => w.priceUsd)).toEqual([2]);
    expect(s.traders!.vsMedianBasis).toBeCloseTo(2);
    expect(s.vsWaterline).toBeCloseTo(3 / 3.1 - 1);
    expect(s.basisLastAt).toEqual({ t: 10, where: 'traded' });
    expect(s.waterlineLastAt).toEqual({ t: 10, where: 'traded' });
  });

  it('still ranks the wallet when the price is unknown', () => {
    const s = whereYouStand({ wallet: 'ME', amount: 1, basis: 1.5, priceUsd: null, positions: book, waterlineUsd: null, walls: [] });
    expect(s.pnl).toBeNull();
    expect(s.overhead).toBeNull();
    expect(s.inWay).toBeNull();
    expect(s.rank!.boughtLowerThan).toBeCloseTo(90);
    expect(s.traders).toBeNull();
    expect(s.basisLastAt.where).toBe('no-chart');
    expect(s.waterlineLastAt).toBeNull();
  });
});
