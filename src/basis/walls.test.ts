import { describe, expect, it } from 'vitest';
import type { Priced } from './bins.ts';
import { findWalls } from './walls.ts';

const p = (amount: number, avgBuyUsd: number | null): Priced => ({ amount, avgBuyUsd });

/** `n` holders spread tightly around `price`, `each` tokens apiece. */
const cluster = (price: number, n: number, each: number) => Array.from({ length: n }, (_, i) => p(each, price * (1 + (i - n / 2) * 0.004)));

describe('findWalls', () => {
  it('finds two clusters above the price, nearest first', () => {
    const walls = findWalls([...cluster(2, 10, 100), ...cluster(5, 10, 300), p(50, 0.5)], 1, 10_000);
    expect(walls).toHaveLength(2);
    expect(walls[0]!.priceUsd).toBeCloseTo(2, 1);
    expect(walls[1]!.priceUsd).toBeCloseTo(5, 1);
    expect(walls[0]!.share).toBeCloseTo(0.25);
    expect(walls[1]!.share).toBeCloseTo(0.75);
    expect(walls[1]!.strength).toBe(1);
    expect(walls[0]!.strength).toBeCloseTo(1 / 3);
    expect(walls[1]!.supplyPct).toBeCloseTo(30);
    expect(walls[0]!.distance).toBeCloseTo(1, 1);
    expect(walls[0]!.holders).toBe(10);
  });

  it('uses the exact average basis inside the wall, not the bin centre', () => {
    const [w] = findWalls([p(100, 3), p(300, 3.05), p(1, 10)], 1, null);
    expect(w!.priceUsd).toBeCloseTo((100 * 3 + 300 * 3.05) / 400, 4);
    expect(w!.lo).toBeLessThan(3);
    expect(w!.hi).toBeGreaterThan(3.05);
  });

  it('makes a single underwater holder one full-strength wall', () => {
    const walls = findWalls([p(100, 4)], 1, 1000);
    expect(walls).toHaveLength(1);
    expect(walls[0]).toMatchObject({ share: 1, strength: 1, holders: 1 });
  });

  it('returns no walls when nobody is underwater', () => {
    expect(findWalls([p(100, 0.5), p(100, 1)], 1, 1000)).toEqual([]);
  });

  it('returns no walls without a price or priced holders', () => {
    expect(findWalls([p(100, 4)], null, 1000)).toEqual([]);
    expect(findWalls([p(100, null)], 1, 1000)).toEqual([]);
    expect(findWalls([], 1, 1000)).toEqual([]);
  });

  it('finds no walls in an even spread', () => {
    const even = Array.from({ length: 200 }, (_, i) => p(10, 1.01 * Math.pow(1.02, i)));
    expect(findWalls(even, 1, null)).toEqual([]);
  });

  it('drops clusters below the minimum share', () => {
    const book = [...cluster(5, 10, 1000), p(10, 2)];
    expect(findWalls(book, 1, null)).toHaveLength(1);
    expect(findWalls(book, 1, null, { prominence: 0 })).toHaveLength(1);
    expect(findWalls(book, 1, null, { prominence: 0, minShare: 0 })).toHaveLength(2);
  });

  it('ignores bases beyond the max multiple when placing walls', () => {
    const walls = findWalls([...cluster(2, 10, 100), p(5000, 1e6)], 1, null);
    expect(walls).toHaveLength(1);
    expect(walls[0]!.priceUsd).toBeCloseTo(2, 1);
    // The far-off holder still counts in the underwater total.
    expect(walls[0]!.share).toBeCloseTo(1000 / 6000);
  });

  it('keeps only the strongest walls', () => {
    const many = [2, 4, 8, 16, 32, 64].flatMap((price, i) => cluster(price, 5, 100 * (i + 1)));
    const walls = findWalls(many, 1, null, { maxWalls: 3 });
    expect(walls.map((w) => Math.round(w.priceUsd))).toEqual([16, 32, 64]);
  });

  it('handles every holder at the same basis just above the price', () => {
    const walls = findWalls([p(100, 1.001), p(200, 1.001)], 1, null);
    expect(walls).toHaveLength(1);
    expect(walls[0]!.priceUsd).toBeCloseTo(1.001);
  });
});
