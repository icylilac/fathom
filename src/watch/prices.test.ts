import { describe, expect, it } from 'vitest';
import type { CgClient } from '../cg/client.ts';
import { changeSince, chunks, fetchTokens } from './prices.ts';

const A = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const B = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

function fakeClient(prices: Record<string, string>): CgClient & { paths: string[] } {
  const paths: string[] = [];
  return {
    paths,
    calls: 0,
    async get(path: string) {
      paths.push(path);
      const mints = path.split('/').at(-1)!.split(',');
      return {
        data: mints
          .filter((m) => m in prices)
          .map((m) => ({ id: `solana_${m}`, attributes: { address: m, name: m.slice(0, 4), symbol: m.slice(0, 3), decimals: 6, price_usd: prices[m] } })),
      };
    },
  } as unknown as CgClient & { paths: string[] };
}

describe('fetchTokens', () => {
  it('prices every known token by mint, in one call for up to 30', async () => {
    const client = fakeClient({ [A]: '0.08', [B]: '0.00002' });
    const out = await fetchTokens(client, [A, B, A]);
    expect(out.get(A)?.priceUsd).toBe(0.08);
    expect(out.get(B)?.priceUsd).toBe(0.00002);
    expect(client.paths).toEqual([`onchain/networks/solana/tokens/multi/${A},${B}`]);
  });

  it('leaves out tokens CoinGecko does not know', async () => {
    const out = await fetchTokens(fakeClient({ [A]: '1' }), [A, B]);
    expect([...out.keys()]).toEqual([A]);
  });
});

describe('chunks and changeSince', () => {
  it('splits a list into calls', () => {
    expect(chunks([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('measures the change since a reference price', () => {
    expect(changeSince(1.5, 1)).toBeCloseTo(0.5);
    expect(changeSince(null, 1)).toBeNull();
    expect(changeSince(1, 0)).toBeNull();
  });
});
