import { describe, expect, it } from 'vitest';
import type { TrendingToken } from '../board/trending.ts';
import { isAddress } from '../solana/address.ts';
import { biggestMove, FEATURES, STEPS, TRY, trendingStrip } from './model.ts';

const t = (rank: number, price: number | null, h24: number | null): TrendingToken => ({
  rank,
  mint: `m${rank}`,
  symbol: `T${rank}`,
  name: `Token ${rank}`,
  image: null,
  pool: { address: '', name: '', dex: '', createdAt: null, reserveUsd: null },
  priceUsd: price,
  fdvUsd: null,
  marketCapUsd: null,
  change: { h1: null, h6: null, h24 },
  volume24hUsd: null,
  trades24h: null,
});

describe('home model', () => {
  it('shows the top trending tokens that have a price', () => {
    const list = [t(1, 1, 0), t(2, null, 0), t(3, 1, 0), t(4, 1, 0)];
    expect(trendingStrip(list, 2).map((x) => x.rank)).toEqual([1, 3]);
  });

  it('finds the biggest 24h move either way, and none when nothing moved', () => {
    expect(biggestMove([t(1, 1, 12), t(2, 1, -40), t(3, 1, null)])?.rank).toBe(2);
    expect(biggestMove([t(1, 1, 0), t(2, 1, null)])).toBeNull();
    expect(biggestMove([])).toBeNull();
  });

  it('offers real token addresses to try', () => {
    expect(TRY.length).toBeGreaterThanOrEqual(3);
    for (const x of TRY) expect(isAddress(x.mint)).toBe(true);
  });

  it('has a tile for every feature and avoids the old word for the avg entry', () => {
    expect(FEATURES.map((f) => f.art)).toEqual(['entry', 'stand', 'exit', 'board', 'snapshot', 'extension']);
    const copy = [...FEATURES.flatMap((f) => [f.title, f.body, f.cta]), ...STEPS.flatMap((s) => [s.title, s.body])].join(' ');
    expect(copy).not.toMatch(/waterline/i);
  });
});
