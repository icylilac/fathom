import { describe, expect, it } from 'vitest';
import type { Position } from './types.ts';
import { waterline } from './waterline.ts';

const pos = (amount: number, avgBuyUsd: number | null): Position => ({
  wallet: 'W',
  amount,
  amountSource: 'tape',
  avgBuyUsd,
  basisSource: avgBuyUsd === null ? null : 'tape',
  label: null,
});

describe('waterline', () => {
  it('weights the buy price by amount held', () => {
    const w = waterline([pos(100, 1), pos(300, 3)], 2, 1000);
    expect(w.priceUsd).toBeCloseTo(2.5);
  });

  it('counts underwater supply position by position', () => {
    const w = waterline([pos(100, 1), pos(300, 3), pos(600, null)], 2, 1000);
    expect(w.underwaterAmount).toBe(300);
    expect(w.underwaterPct).toBeCloseTo(75);
    expect(w.underwaterSupplyPct).toBeCloseTo(30);
  });

  it('reports how far the price sits from the waterline', () => {
    expect(waterline([pos(100, 2)], 1, null).gap).toBeCloseTo(-0.5);
    expect(waterline([pos(100, 2)], 3, null).gap).toBeCloseTo(0.5);
  });

  it('does not count a holder at exactly the price as underwater', () => {
    expect(waterline([pos(100, 2)], 2, 1000).underwaterAmount).toBe(0);
  });

  it('returns nulls when nothing is priced', () => {
    const w = waterline([pos(100, null)], 2, 1000);
    expect(w).toEqual({ priceUsd: null, underwaterAmount: 0, underwaterPct: null, underwaterSupplyPct: null, gap: null });
  });

  it('still gives a waterline without a current price', () => {
    const w = waterline([pos(100, 2)], null, 1000);
    expect(w.priceUsd).toBe(2);
    expect(w.underwaterPct).toBeNull();
    expect(w.gap).toBeNull();
  });
});
