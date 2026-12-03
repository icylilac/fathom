import { describe, expect, it } from 'vitest';
import info from './__fixtures__/info.json';
import token from './__fixtures__/token.json';
import { num, parseInfo, parseToken } from './parse.ts';

describe('num', () => {
  it('reads CoinGecko number strings and keeps unknowns as null', () => {
    expect(num('0.0955')).toBeCloseTo(0.0955);
    expect(num(12)).toBe(12);
    expect(num(null)).toBeNull();
    expect(num('')).toBeNull();
    expect(num('abc')).toBeNull();
  });
});

describe('parseToken', () => {
  it('reads price, supply and liquidity', () => {
    const t = parseToken(token);
    expect(t.address).toBe('Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk');
    expect(t.symbol).toBeTruthy();
    expect(t.priceUsd).toBeGreaterThan(0);
    expect(t.totalSupply).toBeGreaterThan(0);
    expect(t.liquidityUsd).toBeGreaterThan(0);
  });

  it('throws on an unexpected shape', () => {
    expect(() => parseToken({ status: { error_code: 404 } })).toThrow(/data.attributes/);
  });
});

describe('parseInfo', () => {
  it('reads holder count and distribution', () => {
    const i = parseInfo(info);
    expect(i.holdersCount).toBeGreaterThan(1000);
    expect(i.distribution.top10).toBeGreaterThan(0);
    const total = (i.distribution.top10 ?? 0) + (i.distribution.next10 ?? 0) + (i.distribution.next20 ?? 0) + (i.distribution.rest ?? 0);
    expect(total).toBeCloseTo(100, 0);
  });
});
