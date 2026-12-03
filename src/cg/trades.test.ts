import { describe, expect, it } from 'vitest';
import tape from './__fixtures__/trades_range.json';
import type { CgClient, Query } from './client.ts';
import { parseTrades } from './parse.ts';
import { fetchTape } from './trades.ts';

const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';

describe('parseTrades', () => {
  it('works out the side from the token, not from the pool', () => {
    const { trades, nextCursor } = parseTrades(tape, MINT);
    expect(trades.length).toBeGreaterThan(0);
    expect(nextCursor).toBeTruthy();
    for (const t of trades) {
      expect(['buy', 'sell']).toContain(t.side);
      expect(t.amount).toBeGreaterThan(0);
      expect(t.priceUsd).toBeGreaterThan(0);
    }
  });

  it('reads a sell when the wallet sent the token', () => {
    const json = {
      data: [
        {
          attributes: {
            from_token_address: MINT,
            to_token_address: 'SOL',
            from_token_amount: '10',
            price_from_in_usd: '0.5',
            tx_from_address: 'W',
            block_timestamp: '2026-12-03T00:00:00Z',
            tx_hash: 'h',
          },
        },
      ],
    };
    const [t] = parseTrades(json, MINT).trades;
    expect(t).toMatchObject({ side: 'sell', amount: 10, priceUsd: 0.5, valueUsd: 5, wallet: 'W', anomalous: false });
  });

  it('keeps the anomalous flag so the engine can skip bad prints', () => {
    const json = {
      data: [
        {
          attributes: {
            to_token_address: MINT,
            to_token_amount: '1',
            price_to_in_usd: '999',
            tx_from_address: 'W',
            block_timestamp: '2026-12-03T00:00:00Z',
            tx_hash: 'h',
            is_anomalous: true,
          },
        },
      ],
    };
    expect(parseTrades(json, MINT).trades[0]?.anomalous).toBe(true);
  });
});

function fakeClient(pages: unknown[]): CgClient & { queries: Query[] } {
  const queries: Query[] = [];
  let i = 0;
  return {
    queries,
    calls: 0,
    async get<T>(_path: string, query?: Query) {
      queries.push(query ?? {});
      return pages[i++] as T;
    },
  };
}

describe('fetchTape', () => {
  const page = (cursor: string | null) => ({ ...tape, meta: { next_cursor: cursor } });

  it('follows the cursor until it runs out', async () => {
    const client = fakeClient([page('a'), page('b'), page(null)]);
    const result = await fetchTape(client, MINT, { from: 1, to: 2 });
    expect(result.pages).toBe(3);
    expect(result.truncated).toBe(false);
    expect(client.queries.map((q) => q.cursor)).toEqual([undefined, 'a', 'b']);
  });

  it('stops at maxPages and says so', async () => {
    const client = fakeClient([page('a'), page('b'), page('c')]);
    const result = await fetchTape(client, MINT, { from: 1, to: 2, maxPages: 2 });
    expect(result.pages).toBe(2);
    expect(result.truncated).toBe(true);
  });

  it('rejects windows CoinGecko would refuse', async () => {
    await expect(fetchTape(fakeClient([]), MINT, { from: 5, to: 5 })).rejects.toThrow(/earlier/);
    await expect(fetchTape(fakeClient([]), MINT, { from: 0, to: 31 * 86400 })).rejects.toThrow(/30 days/);
  });
});
