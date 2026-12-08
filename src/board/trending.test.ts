import { describe, expect, it } from 'vitest';
import fixture from './__fixtures__/trending_pools.json';
import { fetchTrending, parseTrending } from './trending.ts';

const SOL = 'solana_So11111111111111111111111111111111111111112';

describe('parseTrending', () => {
  it('turns ranked pools into ranked tokens, with the pool they trend in', () => {
    const list = parseTrending(fixture);
    expect(list[0]).toMatchObject({
      rank: 1,
      mint: '4it4auVMDWy5Bf4VhvYPhfV4LERvei5sTmyeKm5fj1Ru',
      symbol: 'SANTAHAT',
      name: 'Santa Hat',
      pool: { address: 'AYzvYWV6Q2pHWs18JRAesCZUzxRp6JVg8WavWbVmk1Gs', name: 'SANTAHAT / SOL', dex: 'pumpswap' },
    });
    expect(list[0]!.image).toMatch(/^https:/);
    expect(list[0]!.priceUsd).toBeCloseTo(0.00013956, 8);
    expect(list[0]!.change.h24).toBeCloseTo(527.819);
    expect(list[0]!.trades24h).toBe(52924 + 37806);
    expect(list[0]!.pool.createdAt).toBe(Date.parse('2026-12-07T17:16:30Z'));
  });

  it('keeps each token once, at its best rank', () => {
    const list = parseTrending(fixture);
    const mints = list.map((t) => t.mint);
    expect(new Set(mints).size).toBe(mints.length);
    expect(list.filter((t) => t.symbol === 'ANSEM')).toHaveLength(1);
    expect(list.map((t) => t.rank)).toEqual(list.map((_, i) => i + 1));
  });

  it('ranks the token on a USDC pair, not USDC', () => {
    const spcx = parseTrending(fixture).find((t) => t.symbol === 'SPCX');
    expect(spcx?.mint).not.toBe('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
  });

  it('reads the token from the quote side when SOL is the base', () => {
    const json = {
      data: [
        {
          attributes: { name: 'SOL / FOO', address: 'Pool1', quote_token_price_usd: '0.5', fdv_usd: '999', price_change_percentage: { h1: '4' } },
          relationships: { base_token: { data: { id: SOL } }, quote_token: { data: { id: 'solana_Foo111' } }, dex: { data: { id: 'raydium' } } },
        },
      ],
      included: [{ id: 'solana_Foo111', attributes: { symbol: 'FOO', name: 'Foo', image_url: 'missing.png' } }],
    };
    const [foo] = parseTrending(json);
    expect(foo).toMatchObject({ mint: 'Foo111', symbol: 'FOO', priceUsd: 0.5, image: null, fdvUsd: null });
    // The pool's change is the base token's, so it says nothing about FOO.
    expect(foo!.change.h1).toBeNull();
  });

  it('skips pools of two quote tokens and survives missing fields', () => {
    const json = {
      data: [
        {
          attributes: {},
          relationships: { base_token: { data: { id: SOL } }, quote_token: { data: { id: 'solana_EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' } } },
        },
      ],
    };
    expect(parseTrending(json)).toEqual([]);
    expect(parseTrending({})).toEqual([]);
  });
});

describe('fetchTrending', () => {
  const pool = (i: number) => ({
    attributes: { name: `T${i} / SOL`, address: `Pool${i}` },
    relationships: { base_token: { data: { id: `solana_Mint${i % 25}` } }, quote_token: { data: { id: SOL } } },
  });
  function client(pages: number) {
    const asked: Array<Record<string, unknown>> = [];
    return {
      asked,
      calls: 0,
      async get<T>(_path: string, query: Record<string, unknown> = {}): Promise<T> {
        asked.push(query);
        const p = Number(query.page);
        const data = p <= pages ? Array.from({ length: 20 }, (_, i) => pool((p - 1) * 20 + i)) : [];
        return { data, included: [] } as T;
      },
    };
  }

  it('asks for the window with both tokens included, and stops once it has enough', async () => {
    const c = client(5);
    const list = await fetchTrending(c, { duration: '1h', limit: 10 });
    expect(list).toHaveLength(10);
    expect(c.asked).toEqual([{ duration: '1h', include: 'base_token,quote_token', page: 1 }]);
  });

  it('pages on when duplicates leave it short, up to the cap', async () => {
    const c = client(5);
    // Mints repeat every 25 pools, so three pages hold only 25 distinct tokens.
    const list = await fetchTrending(c, { limit: 30, maxPages: 3 });
    expect(c.asked.map((q) => q.page)).toEqual([1, 2, 3]);
    expect(list).toHaveLength(25);
    expect(list.at(-1)!.rank).toBe(25);
  });

  it('stops at a short page', async () => {
    const c = client(1);
    await fetchTrending(c, { limit: 40, maxPages: 3 });
    expect(c.asked).toHaveLength(2);
  });
});
