import { describe, expect, it } from 'vitest';
import { compact, finePct, pct, shortDate, signedPct, usd, usdShort } from './format.ts';

describe('format', () => {
  it('formats prices across many orders of magnitude', () => {
    expect(usd(1234.567)).toBe('$1,234.57');
    expect(usd(0.0855)).toBe('$0.0855');
    expect(usd(0.000002071)).toBe('$0.00000207');
    expect(usd(0)).toBe('$0');
    expect(usd(null)).toBe('n/a');
    expect(usd(Number.NaN)).toBe('n/a');
  });

  it('formats percentages', () => {
    expect(pct(7.25)).toBe('7.3%');
    expect(pct(74.6)).toBe('75%');
    expect(pct(null)).toBe('n/a');
    expect(pct(0.004)).toBe('<0.1%');
    expect(pct(0)).toBe('0.0%');
  });

  it('signs ratios', () => {
    expect(signedPct(-0.43)).toBe('−43%');
    expect(signedPct(1.2)).toBe('+120%');
    expect(signedPct(0)).toBe('0%');
    expect(signedPct(null)).toBe('n/a');
  });

  it('compacts large amounts', () => {
    expect(compact(1_250_000)).toBe('1.3M');
    expect(compact(undefined)).toBe('n/a');
  });

  it('prints dates in UTC', () => {
    expect(shortDate(Date.UTC(2026, 11, 3, 20, 49))).toMatch(/Dec 3.*20:49 UTC/);
    expect(shortDate(null)).toBe('n/a');
  });
});

describe('finePct', () => {
  it('keeps two decimals under 1%, one under 10% and none above', () => {
    expect(finePct(0.0014)).toBe('+0.14%');
    expect(finePct(-0.081)).toBe('−8.1%');
    expect(finePct(0.53)).toBe('+53%');
  });

  it('prints zero and rounding-to-zero without a sign', () => {
    expect(finePct(0)).toBe('0%');
    expect(finePct(0.00001)).toBe('0%');
    expect(finePct(null)).toBe('n/a');
  });
});

describe('usdShort', () => {
  it('shortens thousands and millions, and rounds small amounts', () => {
    expect(usdShort(2_269_349.25)).toBe('$2.27M');
    expect(usdShort(3_880.7)).toBe('$3.88K');
    expect(usdShort(135.25)).toBe('$135');
    expect(usdShort(undefined)).toBe('n/a');
  });
});
