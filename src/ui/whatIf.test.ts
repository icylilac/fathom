import { describe, expect, it } from 'vitest';
import type { Position } from '../basis/types.ts';
import { underwaterAt } from './whatIf.ts';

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
