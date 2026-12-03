import { describe, expect, it } from 'vitest';
import { binIndex, costProfile, logBins } from './bins.ts';

describe('logBins', () => {
  it('spaces bins by equal ratios', () => {
    const bins = logBins(1, 1000, 3);
    expect(bins.map((b) => [b.lo, b.hi])).toEqual([
      [1, expect.closeTo(10, 9)],
      [expect.closeTo(10, 9), expect.closeTo(100, 9)],
      [expect.closeTo(100, 9), 1000],
    ]);
    expect(bins[1]!.mid).toBeCloseTo(Math.sqrt(10 * 100));
  });

  it('returns nothing for an empty or invalid range', () => {
    expect(logBins(0, 10, 4)).toEqual([]);
    expect(logBins(5, 5, 4)).toEqual([]);
    expect(logBins(1, 10, 0)).toEqual([]);
  });
});

describe('binIndex', () => {
  const bins = logBins(1, 1000, 3);
  it('finds the bin for a price, with the top edge in the last bin', () => {
    expect(binIndex(bins, 1)).toBe(0);
    expect(binIndex(bins, 50)).toBe(1);
    expect(binIndex(bins, 1000)).toBe(2);
  });

  it('returns -1 outside the range', () => {
    expect(binIndex(bins, 0.5)).toBe(-1);
    expect(binIndex(bins, 1001)).toBe(-1);
    expect(binIndex([], 1)).toBe(-1);
  });
});

describe('costProfile', () => {
  it('sums amount, cost and holders per bin and skips what it cannot place', () => {
    const bins = costProfile(
      [
        { amount: 10, avgBuyUsd: 2 },
        { amount: 30, avgBuyUsd: 3 },
        { amount: 5, avgBuyUsd: 500 },
        { amount: 99, avgBuyUsd: null },
        { amount: 99, avgBuyUsd: 5000 },
      ],
      1,
      1000,
      3,
    );
    expect(bins.map((b) => b.amount)).toEqual([40, 0, 5]);
    expect(bins[0]!.cost).toBeCloseTo(110);
    expect(bins[0]!.holders).toBe(2);
  });
});
