import { describe, expect, it } from 'vitest';
import holders from './__fixtures__/top_holders.json';
import traders from './__fixtures__/top_traders.json';
import { parseTopHolders, parseTopTraders } from './parse.ts';

describe('parseTopHolders', () => {
  it('keeps rank order and supply share', () => {
    const h = parseTopHolders(holders);
    expect(h.length).toBeGreaterThan(0);
    expect(h[0]?.rank).toBe(1);
    expect(h[0]?.pct).toBeGreaterThan(0);
  });

  it('keeps a missing buy price as null, not zero', () => {
    const h = parseTopHolders(holders);
    expect(h.some((x) => x.avgBuyUsd === null)).toBe(true);
    expect(h.every((x) => x.avgBuyUsd === null || x.avgBuyUsd > 0)).toBe(true);
  });
});

describe('parseTopTraders', () => {
  it('reads average buy price and volumes', () => {
    const t = parseTopTraders(traders);
    expect(t.length).toBeGreaterThan(0);
    expect(t[0]?.avgBuyUsd).toBeGreaterThan(0);
    expect(t[0]?.boughtAmount).toBeGreaterThan(0);
  });
});
