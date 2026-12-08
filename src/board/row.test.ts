import { describe, expect, it } from 'vitest';
import { analysis, trending } from './__fixtures__/make.ts';
import { boardRow } from './row.ts';

describe('boardRow', () => {
  it('carries the waterline, the underwater share and the coverage', () => {
    // 300 tokens bought at $2 and 100 at $0.5, priced at $1: 75% of the priced supply is underwater.
    const row = boardRow(
      trending('foo'),
      analysis(1, [
        [300, 2],
        [100, 0.5],
      ]),
    );
    expect(row.priceUsd).toBe(1);
    expect(row.waterlineUsd).toBeCloseTo((300 * 2 + 100 * 0.5) / 400);
    expect(row.gap).toBeCloseTo(1 / 1.625 - 1);
    expect(row.underwaterPct).toBeCloseTo(75);
    expect(row.underwaterSupplyPct).toBeCloseTo(30);
    expect(row.knownPct).toBeCloseTo(40);
    expect(row.confidence).toBe('good');
    expect(row.pricedWallets).toBe(2);
    expect(row.calls).toBe(8);
  });

  it('points at the nearest wall above the price', () => {
    const row = boardRow(
      trending('foo'),
      analysis(1, [
        [200, 1.5],
        [200, 3],
        [50, 0.5],
      ]),
    );
    expect(row.walls).toBeGreaterThan(0);
    expect(row.wall!.distance).toBeGreaterThan(0);
    expect(row.wall!.priceUsd).toBeLessThan(2);
  });

  it('has no wall when nobody is underwater', () => {
    const row = boardRow(
      trending('foo'),
      analysis(5, [
        [200, 1],
        [100, 2],
      ]),
    );
    expect(row.underwaterPct).toBe(0);
    expect(row.wall).toBeNull();
  });

  it("falls back to the pool's price when the token has none", () => {
    const a = analysis(1, [[10, 1]]);
    const row = boardRow(trending('foo', { priceUsd: 0.25 }), { ...a, token: { ...a.token, priceUsd: null } });
    expect(row.priceUsd).toBe(0.25);
  });
});
