import { describe, expect, it } from 'vitest';
import type { TokenMarket } from '../cg/types.ts';
import type { Watched } from './store.ts';
import { watchRows } from './view.ts';

const M = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const watched = (last: Watched['last']): Watched => ({ mint: M, symbol: 'U', name: 'Useless', image: null, addedAt: 0, addedPriceUsd: 0.1, last });
const prices = (p: number | null) => new Map([[M, { address: M, priceUsd: p } as TokenMarket]]);

describe('watchRows', () => {
  it('compares the price with when it was added and with the last read', () => {
    const [r] = watchRows([watched({ at: 1, avgEntryUsd: 0.16, nextWallUsd: 0.15, underwaterPct: 50 })], prices(0.12));
    expect(r!.sinceAdded).toBeCloseTo(0.2);
    expect(r!.vsAvgEntry).toBeCloseTo(-0.25);
    expect(r!.toNextWall).toBeCloseTo(0.25);
  });

  it('drops a wall the price has already passed, and works without a read or a price', () => {
    expect(watchRows([watched({ at: 1, avgEntryUsd: null, nextWallUsd: 0.1, underwaterPct: null })], prices(0.12))[0]!.toNextWall).toBeNull();
    const [r] = watchRows([watched(null)], new Map());
    expect(r).toMatchObject({ priceUsd: null, sinceAdded: null, vsAvgEntry: null, toNextWall: null });
  });
});
