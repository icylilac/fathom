import { describe, expect, it } from 'vitest';
import { compact, pct, shortDate, signedPct, usd } from './format.ts';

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
