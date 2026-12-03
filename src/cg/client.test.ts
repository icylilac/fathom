import { describe, expect, it } from 'vitest';
import { createLimiter } from '../lib/limiter.ts';
import { buildUrl, createClient } from './client.ts';

const limiter = createLimiter({ perMinute: 10_000, concurrency: 4 });

describe('buildUrl', () => {
  it('joins base, path and query, skipping undefined values', () => {
    expect(buildUrl('/api/cg/', '/onchain/search/pools', { query: 'bonk', network: 'solana', page: undefined })).toBe(
      '/api/cg/onchain/search/pools?query=bonk&network=solana',
    );
  });
});

describe('createClient', () => {
  it('retries a 429 and counts every call', async () => {
    let n = 0;
    const fakeFetch = (async () => {
      n++;
      return n === 1 ? new Response('slow down', { status: 429, headers: { 'retry-after': '0' } }) : Response.json({ ok: true });
    }) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'https://x.test', fetch: fakeFetch, limiter, cache: false });
    await expect(client.get('simple/price', { ids: 'solana' })).resolves.toEqual({ ok: true });
    expect(client.calls).toBe(2);
  });

  it('surfaces a 404 without retrying', async () => {
    const fakeFetch = (async () => new Response('nope', { status: 404 })) as unknown as typeof fetch;
    const client = createClient({ baseUrl: 'https://x.test', fetch: fakeFetch, limiter, cache: false });
    await expect(client.get('onchain/pools/trending_search')).rejects.toMatchObject({ status: 404 });
    expect(client.calls).toBe(1);
  });
});
