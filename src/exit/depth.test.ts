import { describe, expect, it } from 'vitest';
import { depthAt, sideUsd, swap } from './depth.ts';

describe('swap', () => {
  it('matches x·y=k on a pool with $1M a side', () => {
    // $10k in, no fee: out = 1M · 10k / (1M + 10k)
    const s = swap(2_000_000, 0, 10_000);
    expect(s.outUsd).toBeCloseTo((1_000_000 * 10_000) / 1_010_000, 6);
    expect(s.impact).toBeCloseTo(10_000 / 1_010_000, 10);
    expect(s.feeUsd).toBe(0);
  });

  it('takes the fee off the input before the curve', () => {
    const s = swap(2_000_000, 0.003, 10_000);
    expect(s.feeUsd).toBeCloseTo(30, 10);
    expect(s.outUsd).toBeCloseTo((1_000_000 * 9_970) / 1_009_970, 6);
    expect(s.outUsd).toBeLessThan(swap(2_000_000, 0, 10_000).outUsd);
  });

  it('costs almost nothing for a tiny swap and almost everything for a huge one', () => {
    expect(swap(1_000_000, 0, 1).impact).toBeLessThan(1e-5);
    expect(swap(1_000, 0, 1_000_000).impact).toBeGreaterThan(0.99);
  });

  it('never gives more out than the other side holds', () => {
    expect(swap(10_000, 0, 1e12).outUsd).toBeLessThan(sideUsd(10_000));
  });

  it('gives nothing from an empty pool and nothing for nothing', () => {
    expect(swap(0, 0.003, 100)).toMatchObject({ outUsd: 0, impact: 1 });
    expect(swap(1_000, 0.003, 0)).toMatchObject({ outUsd: 0, impact: 0 });
  });
});

describe('depthAt', () => {
  it('is the size where impact reaches the target', () => {
    const d = depthAt(2_000_000, 0.0025, 0.02);
    expect(swap(2_000_000, 0.0025, d).impact).toBeCloseTo(0.02, 10);
  });

  it('is zero for an empty pool or a meaningless target', () => {
    expect(depthAt(0, 0, 0.02)).toBe(0);
    expect(depthAt(1_000, 0, 0)).toBe(0);
    expect(depthAt(1_000, 0, 1)).toBe(0);
  });
});
