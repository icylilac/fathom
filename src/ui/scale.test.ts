import { describe, expect, it } from 'vitest';
import { linearScale, logScale, niceTicks, padDomain, priceScale } from './scale.ts';

describe('linearScale', () => {
  it('maps and inverts, including a flipped range for SVG y', () => {
    const y = linearScale([0, 10], [100, 0]);
    expect(y(0)).toBe(100);
    expect(y(5)).toBe(50);
    expect(y.invert(25)).toBeCloseTo(7.5);
    expect(y.log).toBe(false);
  });
});

describe('logScale', () => {
  it('gives equal space to equal ratios', () => {
    const y = logScale([1, 100], [0, 200]);
    expect(y(10)).toBeCloseTo(100);
    expect(y.invert(100)).toBeCloseTo(10);
  });

  it('ticks on 1-2-5 steps inside the domain', () => {
    expect(logScale([0.001, 0.1], [0, 1]).ticks(10)).toEqual([0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1]);
  });

  it('thins ticks to roughly the count asked for', () => {
    expect(logScale([1e-9, 1], [0, 1]).ticks(5).length).toBeLessThanOrEqual(6);
  });

  it('uses round linear steps when few powers of ten are in view', () => {
    expect(logScale([0.065, 0.29], [0, 1]).ticks(5)).toEqual([0.1, 0.15, 0.2, 0.25]);
  });

  it('falls back to linear ticks for a narrow range', () => {
    expect(logScale([0.031, 0.039], [0, 1]).ticks(4).length).toBeGreaterThanOrEqual(2);
  });
});

describe('priceScale', () => {
  it('goes log only for wide positive ranges', () => {
    expect(priceScale([1, 2], [0, 1]).log).toBe(false);
    expect(priceScale([1, 20], [0, 1]).log).toBe(true);
    expect(priceScale([0, 20], [0, 1]).log).toBe(false);
  });
});

describe('niceTicks', () => {
  it('uses round steps', () => {
    expect(niceTicks(0, 1, 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
    expect(niceTicks(0.0831, 0.0902, 3)).toEqual([0.085, 0.09]);
    expect(niceTicks(5, 5)).toEqual([5]);
  });
});

describe('padDomain', () => {
  it('pads by a ratio and widens a single value', () => {
    const [lo, hi] = padDomain([1, 100], 0.5);
    expect(lo).toBeCloseTo(0.1);
    expect(hi).toBeCloseTo(1000);
    expect(padDomain([2, 2])).toEqual([1.8, 2.2]);
  });
});
