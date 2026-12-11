import { describe, expect, it } from 'vitest';
import holdersJson from '../../src/cg/__fixtures__/top_holders.json';
import tokenJson from '../../src/cg/__fixtures__/token.json';
import tradersJson from '../../src/cg/__fixtures__/top_traders.json';
import tapeJson from '../../src/cg/__fixtures__/trades_range.json';
import type { CgClient, Query } from '../../src/cg/client.ts';
import { HttpError } from '../../src/lib/retry.ts';
import { baseMintOf, createReader } from './reader.ts';

const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const POOL = '6oFWm7KPLfxnwMb3z5xwBoXNSPP3JJyirAPqPSiVcnsp';
const poolJson = { data: { relationships: { base_token: { data: { id: `solana_${MINT}` } } } } };

function fakeClient(o: { status?: number } = {}): CgClient & { log: Array<[string, Query]> } {
  const log: Array<[string, Query]> = [];
  return {
    log,
    get calls() {
      return log.length;
    },
    async get<T>(path: string, query: Query = {}) {
      log.push([path, query]);
      if (o.status) throw new HttpError(o.status, `CoinGecko ${o.status}`);
      if (path.includes('/pools/')) return poolJson as T;
      const tail = path.replace(/^.*\/tokens\/[^/]+/, '') || '/';
      const body: Record<string, unknown> = {
        '/': tokenJson,
        '/top_holders': holdersJson,
        '/top_traders': tradersJson,
        '/trades/range': { ...tapeJson, meta: { next_cursor: null } },
      };
      return body[tail] as T;
    },
  };
}

describe('baseMintOf', () => {
  it('reads the base token out of a pool answer', () => {
    expect(baseMintOf(poolJson)).toBe(MINT);
    expect(baseMintOf({ data: {} })).toBeNull();
    expect(baseMintOf(null)).toBeNull();
  });
});

describe('createReader', () => {
  it('reads a mint with the quick read: no candles', async () => {
    const client = fakeClient();
    const res = await createReader(client, () => 1_000)({ kind: 'mint', address: MINT });
    expect(res.ok && res.readout).toMatchObject({ mint: MINT, at: 1_000 });
    expect(client.log.some(([p]) => p.includes('/ohlcv/'))).toBe(false);
  });

  it('turns a pool into its token once, then reuses the read', async () => {
    const client = fakeClient();
    const read = createReader(client);
    await read({ kind: 'pool', address: POOL });
    const calls = client.log.length;
    const again = await read({ kind: 'pool', address: POOL });
    expect(again.ok).toBe(true);
    expect(client.log.length).toBe(calls);
    expect(client.log.filter(([p]) => p.includes('/pools/'))).toHaveLength(1);
  });

  it('answers a failure with CoinGecko’s status instead of throwing', async () => {
    const res = await createReader(fakeClient({ status: 404 }))({ kind: 'mint', address: MINT });
    expect(res).toMatchObject({ ok: false, status: 404 });
  });
});
