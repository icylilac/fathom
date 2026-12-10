import { describe, expect, it } from 'vitest';
import type { Position } from '../basis/types.ts';
import { underwaterAt, wallsPassed, youAt } from './whatIf.ts';

const pos = (amount: number, avgBuyUsd: number | null): Position => ({
  wallet: `w${amount}-${avgBuyUsd}`,
  amount,
  amountSource: 'holder',
  avgBuyUsd,
  basisSource: avgBuyUsd === null ? null : 'holder',
  label: null,
});

const book = [pos(100, 1), pos(300, 2), pos(600, 4), pos(1000, null)];

describe('underwaterAt', () => {
  it('counts the priced supply bought above the price', () => {
    expect(underwaterAt(book, 0.5)).toBe(100);
    expect(underwaterAt(book, 1.5)).toBe(90);
    expect(underwaterAt(book, 3)).toBe(60);
    expect(underwaterAt(book, 5)).toBe(0);
  });

  it('treats a holder exactly at the price as even, not underwater', () => {
    expect(underwaterAt(book, 4)).toBe(0);
  });

  it('is null when nothing is priced', () => {
    expect(underwaterAt([pos(5, null)], 1)).toBeNull();
    expect(underwaterAt([], 1)).toBeNull();
  });
});

describe('wallsPassed', () => {
  const walls = [
    { priceUsd: 2, share: 0.3 },
    { priceUsd: 3, share: 0.2 },
    { priceUsd: 6, share: 0.1 },
  ];

  it('lists the walls a rally goes through, and the ones still ahead', () => {
    const r = wallsPassed(walls, 1, 3);
    expect(r.crossed.map((w) => w.priceUsd)).toEqual([2, 3]);
    expect(r.left.map((w) => w.priceUsd)).toEqual([6]);
    expect(r.crossedShare).toBeCloseTo(0.5);
  });

  it('crosses nothing on the way down, and keeps every wall ahead', () => {
    const r = wallsPassed(walls, 1, 0.5);
    expect(r.crossed).toEqual([]);
    expect(r.left).toHaveLength(3);
    expect(r.crossedShare).toBe(0);
  });
});

describe('youAt', () => {
  it('values the position at the target, against the average and today', () => {
    const r = youAt(1000, 2, 1, 3)!;
    expect(r.valueUsd).toBe(3000);
    expect(r.unrealizedUsd).toBe(1000);
    expect(r.returnPct).toBeCloseTo(0.5);
    expect(r.changeUsd).toBe(2000);
  });

  it('is null without a balance, a basis or prices', () => {
    expect(youAt(0, 2, 1, 3)).toBeNull();
    expect(youAt(10, 0, 1, 3)).toBeNull();
    expect(youAt(10, 2, 0, 3)).toBeNull();
  });
});
