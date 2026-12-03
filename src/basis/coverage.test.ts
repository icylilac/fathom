import { describe, expect, it } from 'vitest';
import { basisCoverage, confidence } from './coverage.ts';
import type { Position, Source } from './types.ts';

const pos = (amount: number, avgBuyUsd: number | null, basisSource: Source | null): Position => ({
  wallet: String(Math.random()),
  amount,
  amountSource: 'tape',
  avgBuyUsd,
  basisSource,
  label: null,
});

describe('basisCoverage', () => {
  it('splits the priced supply by source', () => {
    const c = basisCoverage([pos(100, 1, 'holder'), pos(50, 1, 'trader'), pos(25, 2, 'tape'), pos(300, null, null)], 1000);
    expect(c.positions).toBe(4);
    expect(c.withBasis).toBe(3);
    expect(c.knownAmount).toBe(175);
    expect(c.knownPct).toBeCloseTo(17.5);
    expect(c.bySourcePct).toEqual({ holder: 10, trader: 5, tape: 2.5 });
    expect(c.unpricedPct).toBeCloseTo(30);
  });

  it('reports no percentages without a supply', () => {
    const c = basisCoverage([pos(100, 1, 'tape')], null);
    expect(c.knownPct).toBeNull();
    expect(c.unpricedPct).toBeNull();
    expect(c.knownAmount).toBe(100);
  });

  it('handles an empty book', () => {
    const c = basisCoverage([], 1000);
    expect(c.knownPct).toBe(0);
    expect(confidence(c)).toBe('low');
  });
});

describe('confidence', () => {
  it('grades by the share of supply with a known basis', () => {
    expect(confidence(basisCoverage([pos(300, 1, 'tape')], 1000))).toBe('good');
    expect(confidence(basisCoverage([pos(100, 1, 'tape')], 1000))).toBe('partial');
    expect(confidence(basisCoverage([pos(10, 1, 'tape')], 1000))).toBe('low');
    expect(confidence(basisCoverage([pos(10, 1, 'tape')], null))).toBe('low');
  });
});
