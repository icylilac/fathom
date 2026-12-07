import { describe, expect, it } from 'vitest';
import type { CgClient } from '../cg/client.ts';
import type { RpcClient } from '../solana/rpc.ts';
import tx from './__fixtures__/memo_tx.json';
import { aroundQuery, sinceQuery, verifySnapshot } from './verify.ts';

const T = 1796612567;

const rpcWith = (result: unknown): RpcClient => ({ call: async <R>() => result as R, calls: 0 });

const ohlcv = (rows: number[][]) => ({ data: { attributes: { ohlcv_list: rows } } });
const tokenJson = {
  data: {
    id: 'solana_x',
    type: 'token',
    attributes: { address: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk', name: 'USELESS', symbol: 'USELESS', decimals: 6, price_usd: '0.12' },
  },
};

function fakeCg(fail: string[] = []) {
  const paths: { path: string; query: unknown }[] = [];
  const cg = {
    calls: 0,
    async get(path: string, query?: unknown) {
      paths.push({ path, query });
      if (fail.some((f) => path.endsWith(f))) throw Object.assign(new Error('x'), { status: 500 });
      if (path.endsWith('/ohlcv/minute')) return ohlcv([[T, 0.079, 0.081, 0.078, 0.08, 10]]);
      if (path.endsWith('/ohlcv/hour')) return ohlcv([[T + 3600, 0.08, 0.14, 0.08, 0.12, 10]]);
      return tokenJson;
    },
  } as unknown as CgClient;
  return { cg, paths };
}

describe('sinceQuery', () => {
  it('uses hourly candles up to 1000 hours, then daily', () => {
    expect(sinceQuery(T, T + 10 * 3600)).toEqual({ period: 'hour', query: { aggregate: 1, limit: 12 } });
    expect(sinceQuery(T, T + 60)).toEqual({ period: 'hour', query: { aggregate: 1, limit: 3 } });
    expect(sinceQuery(T, T + 60 * 86400)).toEqual({ period: 'day', query: { aggregate: 1, limit: 62 } });
  });
});

describe('aroundQuery', () => {
  it('covers an hour each side in 15-minute candles', () => {
    expect(aroundQuery(T)).toEqual({ aggregate: 15, before_timestamp: T + 3600, limit: 8 });
  });
});

describe('verifySnapshot', () => {
  it('reads the snapshot and runs every check', async () => {
    const { cg, paths } = fakeCg();
    const v = await verifySnapshot(rpcWith(tx), cg, 'SIG', T + 7200);
    expect(v.status).toBe('found');
    if (v.status !== 'found') return;
    expect(v.timing).toEqual({ kind: 'on-time', delaySec: 23 });
    expect(v.price.kind).toBe('match');
    expect(v.since.change).toBeCloseTo(0.12 / 0.07984 - 1);
    expect(v.since.walls.map((w) => w.reached)).toEqual([true, true, false]);
    expect(v.token?.priceUsd).toBe(0.12);
    expect(paths.map((p) => p.path.split('/').slice(-2).join('/'))).toEqual([
      'ohlcv/minute',
      'ohlcv/hour',
      'tokens/Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk',
    ]);
  });

  it('still shows the snapshot when CoinGecko fails', async () => {
    const { cg } = fakeCg(['/ohlcv/minute', '/ohlcv/hour', 'Mbonk']);
    const v = await verifySnapshot(rpcWith(tx), cg, 'SIG', T + 7200);
    expect(v.status).toBe('found');
    if (v.status !== 'found') return;
    expect(v.price).toEqual({ kind: 'unknown' });
    expect(v.token).toBeNull();
    expect(v.since.change).toBeNull();
  });

  it('makes no CoinGecko calls for a missing transaction', async () => {
    const { cg, paths } = fakeCg();
    expect(await verifySnapshot(rpcWith(null), cg, 'SIG')).toEqual({ status: 'missing' });
    expect(paths).toHaveLength(0);
  });
});
