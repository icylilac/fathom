import { describe, expect, it } from 'vitest';
import holdersJson from '../cg/__fixtures__/top_holders.json';
import ohlcvJson from '../cg/__fixtures__/ohlcv_day.json';
import tokenJson from '../cg/__fixtures__/token.json';
import tradersJson from '../cg/__fixtures__/top_traders.json';
import tapeJson from '../cg/__fixtures__/trades_range.json';
import type { CgClient, Query } from '../cg/client.ts';
import { HttpError } from '../lib/retry.ts';
import { loadAnalysis, type Progress } from './load.ts';

const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';

/** Answers by path suffix; `missing` paths 404 like CoinGecko does. */
function fakeClient(missing: string[] = []): CgClient & { log: Array<[string, Query]> } {
  const log: Array<[string, Query]> = [];
  return {
    log,
    get calls() {
      return log.length;
    },
    async get<T>(path: string, query: Query = {}) {
      log.push([path, query]);
      const tail = path.replace(/^.*\/tokens\/[^/]+/, '') || '/';
      if (missing.includes(tail)) throw new HttpError(404, 'not found');
      const body: Record<string, unknown> = {
        '/': tokenJson,
        '/top_holders': holdersJson,
        '/top_traders': tradersJson,
        '/ohlcv/hour': ohlcvJson,
        '/trades/range': { ...tapeJson, meta: { next_cursor: null } },
      };
      return body[tail] as T;
    },
  };
}

describe('loadAnalysis', () => {
  it('loads every source and runs the engine', async () => {
    const client = fakeClient();
    const steps: Progress['stage'][] = [];
    const a = await loadAnalysis(client, MINT, { now: 2_000_000_000, onProgress: (p) => steps.push(p.stage) });
    expect(a.token.address).toBe(MINT);
    expect(a.candles.length).toBeGreaterThan(0);
    expect(a.sources.holders).toBeGreaterThan(0);
    expect(a.sources.traders).toBeGreaterThan(0);
    expect(a.tape.trades).toBeGreaterThan(0);
    expect(a.tape.truncated).toBe(false);
    expect(a.tape.oldest).toBeLessThanOrEqual(a.tape.newest!);
    expect(a.calls).toBe(5);
    expect(a.holders).toHaveLength(a.sources.holders!);
    expect(a.traders).toHaveLength(a.sources.traders!);
    expect(a.trades).toHaveLength(a.tape.trades);
    expect(steps).toEqual(['market', 'tape', 'done']);
  });

  it('asks the tape for the window with a USD floor', async () => {
    const client = fakeClient();
    await loadAnalysis(client, MINT, { now: 2_000_000_000, days: 7, minTradeUsd: 25 });
    const [, q] = client.log.find(([p]) => p.endsWith('/trades/range'))!;
    expect(q).toMatchObject({ from: 2_000_000_000 - 7 * 86400, to: 2_000_000_000, trade_volume_in_usd_greater_than: 25 });
  });

  it('carries on without top traders, as for tokens from before Sep 2023', async () => {
    const a = await loadAnalysis(fakeClient(['/top_traders']), MINT, { now: 2_000_000_000 });
    expect(a.sources.traders).toBeNull();
    expect(a.positions.length).toBeGreaterThan(0);
  });

  it('carries on without holders or candles', async () => {
    const a = await loadAnalysis(fakeClient(['/top_holders', '/ohlcv/hour']), MINT, { now: 2_000_000_000 });
    expect(a.sources.holders).toBeNull();
    expect(a.candles).toEqual([]);
  });

  it('skips the candles when asked, saving a call', async () => {
    const client = fakeClient();
    const a = await loadAnalysis(client, MINT, { now: 2_000_000_000, candles: false });
    expect(a.candles).toEqual([]);
    expect(a.calls).toBe(4);
    expect(client.log.some(([p]) => p.includes('/ohlcv/'))).toBe(false);
  });

  it('fails when the token itself is unknown', async () => {
    await expect(loadAnalysis(fakeClient(['/']), MINT)).rejects.toMatchObject({ status: 404 });
  });
});
