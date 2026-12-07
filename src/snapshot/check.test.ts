import { describe, expect, it } from 'vitest';
import type { Candle } from '../cg/types.ts';
import { priceMatch, sinceThen, timing } from './check.ts';
import type { Snapshot } from './payload.ts';

const T = 1_796_612_567;
const candle = (t: number, l: number, h: number): Candle => ({ t, o: l, h, l, c: h, v: 1000 });

const snap: Snapshot = {
  mint: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk',
  symbol: 'USELESS',
  takenAt: T,
  priceUsd: 0.08,
  waterlineUsd: 0.107,
  underwaterPct: 50,
  underwaterSupplyPct: 3.6,
  knownPct: 7,
  confidence: 'low',
  walls: [
    { priceUsd: 0.1, sharePct: 14 },
    { priceUsd: 0.13, sharePct: 22 },
  ],
  you: null,
};

describe('timing', () => {
  it('is on time within 15 minutes, late after', () => {
    expect(timing(T, T + 40)).toEqual({ kind: 'on-time', delaySec: 40 });
    expect(timing(T, T + 15 * 60)).toEqual({ kind: 'on-time', delaySec: 900 });
    expect(timing(T, T + 3 * 3600)).toEqual({ kind: 'late', delaySec: 10800 });
  });

  it('allows a little clock skew, but not a time after the block', () => {
    expect(timing(T, T - 60)).toEqual({ kind: 'on-time', delaySec: 0 });
    expect(timing(T, T - 3600)).toEqual({ kind: 'ahead', aheadSec: 3600 });
  });

  it('is unknown without a block time', () => {
    expect(timing(T, null)).toEqual({ kind: 'unknown' });
  });
});

describe('priceMatch', () => {
  const candles = [candle(T - 7200, 0.05, 0.06), candle(T - 900, 0.078, 0.081), candle(T + 0, 0.079, 0.083), candle(T + 7200, 0.2, 0.3)];

  it('matches a price inside the range of nearby candles, ignoring far ones', () => {
    expect(priceMatch(0.08, candles, T)).toEqual({ kind: 'match', lowUsd: 0.078, highUsd: 0.083 });
  });

  it('matches within 5% outside the range', () => {
    expect(priceMatch(0.086, candles, T).kind).toBe('match');
    expect(priceMatch(0.075, candles, T).kind).toBe('match');
  });

  it('says how far off a made-up price is', () => {
    const hi = priceMatch(0.1, candles, T);
    expect(hi.kind).toBe('off');
    expect(hi.kind === 'off' && hi.off).toBeCloseTo(0.1 / 0.083 - 1);
    const lo = priceMatch(0.039, candles, T);
    expect(lo.kind === 'off' && lo.off).toBeCloseTo(-0.5);
  });

  it('is unknown without a price or nearby candles', () => {
    expect(priceMatch(null, candles, T)).toEqual({ kind: 'unknown' });
    expect(priceMatch(0, candles, T)).toEqual({ kind: 'unknown' });
    expect(priceMatch(0.08, [candle(T - 86400, 1, 2)], T)).toEqual({ kind: 'unknown' });
  });
});

describe('sinceThen', () => {
  it('tracks the change, the range and which walls were reached', () => {
    const s = sinceThen(snap, 0.09, [
      candle(T - 86400, 0.5, 0.9),
      candle(T - 1800, 0.079, 0.081),
      candle(T + 3600, 0.085, 0.112),
      candle(T + 7200, 0.07, 0.095),
    ]);
    expect(s.change).toBeCloseTo(0.125);
    expect(s.highUsd).toBe(0.112);
    expect(s.lowUsd).toBe(0.07);
    expect(s.touchedWaterline).toBe(true);
    expect(s.walls).toEqual([
      { priceUsd: 0.1, sharePct: 14, reached: true },
      { priceUsd: 0.13, sharePct: 22, reached: false },
    ]);
  });

  it('counts the current price as part of the range', () => {
    const s = sinceThen(snap, 0.2, []);
    expect(s.highUsd).toBe(0.2);
    expect(s.walls.every((w) => w.reached)).toBe(true);
  });

  it('leaves unknowns as null', () => {
    const s = sinceThen({ ...snap, priceUsd: null, waterlineUsd: null }, null, []);
    expect(s).toMatchObject({ change: null, highUsd: null, lowUsd: null, touchedWaterline: null });
    expect(s.walls.every((w) => !w.reached)).toBe(true);
  });
});
