import { describe, expect, it } from 'vitest';
import holdersJson from '../cg/__fixtures__/top_holders.json';
import tokenJson from '../cg/__fixtures__/token.json';
import tradersJson from '../cg/__fixtures__/top_traders.json';
import tapeJson from '../cg/__fixtures__/trades_range.json';
import type { CgClient, Query } from '../cg/client.ts';
import { HttpError } from '../lib/retry.ts';
import { loadBoard, readyRows, type Entry } from './load.ts';

const SOL = 'solana_So11111111111111111111111111111111111111112';
const MINTS = ['Mint1111111111111111111111111111', 'Mint2222222222222222222222222222', 'Mint3333333333333333333333333333', 'Mint4444444444444444444444444444'];

function fakeClient(broken: string[] = []): CgClient & { log: Array<[string, Query]> } {
  const log: Array<[string, Query]> = [];
  return {
    log,
    get calls() {
      return log.length;
    },
    async get<T>(path: string, query: Query = {}) {
      log.push([path, query]);
      if (path.endsWith('/trending_pools')) {
        const data = MINTS.map((m, i) => ({
          attributes: { name: `T${i} / SOL`, address: `Pool${i}` },
          relationships: { base_token: { data: { id: `solana_${m}` } }, quote_token: { data: { id: SOL } } },
        }));
        return { data, included: [] } as T;
      }
      const mint = /tokens\/([^/]+)/.exec(path)![1]!;
      if (broken.includes(mint)) throw new HttpError(404, 'not found');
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

describe('loadBoard', () => {
  it('reads every trending token on the quick budget, in trending order', async () => {
    const client = fakeClient();
    const entries = await loadBoard(client, { duration: '1h', now: 2_000_000_000 });
    expect(entries.map((e) => e.status)).toEqual(['ready', 'ready', 'ready', 'ready']);
    expect(entries.map((e) => e.token.mint)).toEqual(MINTS);
    expect(client.log[0]![1]).toMatchObject({ duration: '1h' });
    // No candles on the board.
    expect(client.log.some(([p]) => p.includes('/ohlcv/'))).toBe(false);
    const tape = client.log.find(([p]) => p.endsWith('/trades/range'));
    expect(tape).toBeDefined();
    expect(readyRows(entries)).toHaveLength(4);
  });

  it('marks a token that fails and carries on', async () => {
    const entries = await loadBoard(fakeClient([MINTS[1]!]), { now: 2_000_000_000 });
    expect(entries[1]).toMatchObject({ status: 'failed', httpStatus: 404 });
    expect(readyRows(entries)).toHaveLength(3);
  });

  it('reports the pending list first, then each row as it lands', async () => {
    const seen: Array<readonly Entry[]> = [];
    await loadBoard(fakeClient(), { concurrency: 2, onUpdate: (e) => seen.push(e), now: 2_000_000_000 });
    expect(seen).toHaveLength(1 + MINTS.length);
    expect(seen[0]!.every((e) => e.status === 'pending')).toBe(true);
    expect(seen.at(-1)!.every((e) => e.status === 'ready')).toBe(true);
  });

  it('starts no new tokens once cancelled', async () => {
    const client = fakeClient();
    let stop = false;
    const entries = await loadBoard(client, {
      concurrency: 1,
      now: 2_000_000_000,
      onUpdate: (e) => {
        if (e.some((x) => x.status === 'ready')) stop = true;
      },
      cancelled: () => stop,
    });
    expect(entries.filter((e) => e.status === 'ready')).toHaveLength(1);
    expect(entries.filter((e) => e.status === 'pending')).toHaveLength(3);
  });
});
