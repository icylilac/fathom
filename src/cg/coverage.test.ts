import { describe, expect, it } from 'vitest';
import { holderCoverage, MINT_RE } from './coverage.ts';
import type { Holder } from './types.ts';

const h = (amount: number, pct: number, avgBuyUsd: number | null): Holder => ({
  rank: 1,
  address: 'x',
  label: null,
  amount,
  pct,
  valueUsd: null,
  avgBuyUsd,
  unrealizedPnlUsd: null,
  realizedPnlUsd: null,
});

describe('holderCoverage', () => {
  it('weights the average buy price by amount and ignores unknowns', () => {
    const c = holderCoverage([h(100, 10, 1), h(300, 30, 2), h(500, 50, null)]);
    expect(c.withBasis).toBe(2);
    expect(c.supplyPct).toBe(90);
    expect(c.knownSupplyPct).toBe(40);
    expect(c.avgBuyUsd).toBeCloseTo(1.75);
  });

  it('returns null when nothing is priced', () => {
    expect(holderCoverage([h(1, 1, null)]).avgBuyUsd).toBeNull();
  });
});

describe('MINT_RE', () => {
  it('accepts Solana mints and rejects junk', () => {
    expect(MINT_RE.test('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')).toBe(true);
    expect(MINT_RE.test('0xabc')).toBe(false);
    expect(MINT_RE.test('bonk')).toBe(false);
  });
});
