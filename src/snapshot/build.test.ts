import { describe, expect, it } from 'vitest';
import type { Wall } from '../basis/walls.ts';
import { buildSnapshot } from './build.ts';
import { decodeSnapshot, encodeSnapshot } from './payload.ts';

const wall = (priceUsd: number, share: number): Wall => ({
  priceUsd,
  lo: priceUsd * 0.9,
  hi: priceUsd * 1.1,
  amount: share * 1e6,
  holders: 3,
  share,
  supplyPct: share * 50,
  strength: 1,
  distance: priceUsd / 0.2 - 1,
});

const analysis = {
  token: {
    address: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk',
    name: 'USELESS COIN',
    symbol: 'USELESS',
    decimals: 6,
    image: null,
    priceUsd: 0.2,
    fdvUsd: null,
    marketCapUsd: null,
    totalSupply: 1e9,
    volume24hUsd: null,
    liquidityUsd: null,
  },
  waterline: { priceUsd: 0.31, underwaterAmount: 5e8, underwaterPct: 62.4, underwaterSupplyPct: 40.1, gap: -0.35 },
  walls: [wall(0.6, 0.1), wall(0.25, 0.4), wall(0.9, 0.05), wall(0.4, 0.3)],
  coverage: { positions: 80, withBasis: 60, knownAmount: 7e8, knownPct: 71.2, bySourcePct: { holder: 60, trader: 5, tape: 6.2 }, unpricedPct: 10 },
  confidence: 'good' as const,
};

describe('buildSnapshot', () => {
  it('copies the headline numbers and the three nearest walls', () => {
    const s = buildSnapshot(analysis, { now: 1765011234 });
    expect(s).toMatchObject({
      mint: analysis.token.address,
      symbol: 'USELESS',
      takenAt: 1765011234,
      priceUsd: 0.2,
      waterlineUsd: 0.31,
      underwaterPct: 62.4,
      underwaterSupplyPct: 40.1,
      knownPct: 71.2,
      confidence: 'good',
      you: null,
    });
    expect(s.walls.map((w) => w.priceUsd)).toEqual([0.25, 0.4, 0.6]);
    expect(s.walls.map((w) => w.sharePct)).toEqual([40, 30, 10]);
  });

  it('includes the signer only when they hold the token', () => {
    expect(buildSnapshot(analysis, { now: 1, you: { avgBuyUsd: 0.18, balance: 500 } }).you).toEqual({ avgBuyUsd: 0.18, balance: 500 });
    expect(buildSnapshot(analysis, { now: 1, you: { avgBuyUsd: 0.18, balance: 0 } }).you).toBeNull();
  });

  it('round-trips through the memo', () => {
    const s = buildSnapshot(analysis, { now: 1765011234 });
    const d = decodeSnapshot(encodeSnapshot(s));
    expect(d.ok && d.snapshot).toEqual(s);
  });

  it('defaults the time to now', () => {
    const before = Math.floor(Date.now() / 1000);
    expect(buildSnapshot(analysis).takenAt).toBeGreaterThanOrEqual(before);
  });
});
