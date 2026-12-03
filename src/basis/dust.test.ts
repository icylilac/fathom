import { describe, expect, it } from 'vitest';
import { dropDust, isDust } from './dust.ts';
import type { Position } from './types.ts';

const pos = (amount: number): Position => ({ wallet: 'W', amount, amountSource: 'tape', avgBuyUsd: 1, basisSource: 'tape', label: null });

describe('isDust', () => {
  it('measures dust in dollars when the price is known', () => {
    expect(isDust(pos(10), 0.05, 1e9)).toBe(true);
    expect(isDust(pos(100), 0.05, 1e9)).toBe(false);
    expect(isDust(pos(10), 0.05, 1e9, { minUsd: 0.1 })).toBe(false);
  });

  it('falls back to a share of supply without a price', () => {
    expect(isDust(pos(10), null, 1e9)).toBe(true);
    expect(isDust(pos(1000), null, 1e9)).toBe(false);
  });

  it('keeps everything when neither price nor supply is known', () => {
    expect(isDust(pos(1e-6), null, null)).toBe(false);
  });

  it('always treats empty positions as dust', () => {
    expect(isDust(pos(0), null, null)).toBe(true);
  });
});

describe('dropDust', () => {
  it('removes only the dust', () => {
    expect(dropDust([pos(1), pos(1000)], 0.01, null).map((p) => p.amount)).toEqual([1000]);
  });
});
