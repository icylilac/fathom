import { describe, expect, it } from 'vitest';
import { createLimiter } from '../lib/limiter.ts';
import { createRpc, RpcError } from './rpc.ts';

const limiter = createLimiter({ perMinute: 10_000, concurrency: 4 });
const noWait = { sleep: async () => {}, random: () => 0 };

function fakeFetch(replies: Array<{ status?: number; body: unknown }>) {
  const sent: unknown[] = [];
  const doFetch = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    const r = replies.shift()!;
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { sent, doFetch };
}

describe('createRpc', () => {
  it('posts a JSON-RPC request and returns the result', async () => {
    const f = fakeFetch([{ body: { jsonrpc: '2.0', id: 1, result: { value: 42 } } }]);
    const client = createRpc({ url: '/api/rpc', limiter, fetch: f.doFetch, retry: noWait });
    await expect(client.call('getBalance', ['x'])).resolves.toEqual({ value: 42 });
    expect(f.sent[0]).toMatchObject({ jsonrpc: '2.0', method: 'getBalance', params: ['x'] });
    expect(client.calls).toBe(1);
  });

  it('retries a rate limit, whether it comes as HTTP 429 or inside the body', async () => {
    const f = fakeFetch([
      { status: 429, body: {} },
      { body: { jsonrpc: '2.0', id: 2, error: { code: 429, message: 'Too many requests for a specific RPC call' } } },
      { body: { jsonrpc: '2.0', id: 3, result: 'ok' } },
    ]);
    const client = createRpc({ url: '/api/rpc', limiter, fetch: f.doFetch, retry: noWait });
    await expect(client.call('getTransaction', ['sig'])).resolves.toBe('ok');
    expect(client.calls).toBe(3);
  });

  it('surfaces other RPC errors without retrying', async () => {
    const f = fakeFetch([{ body: { jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'Invalid param' } } }]);
    const client = createRpc({ url: '/api/rpc', limiter, fetch: f.doFetch, retry: noWait });
    const err = await client.call('getTransaction', ['sig']).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RpcError);
    expect((err as RpcError).code).toBe(-32602);
    expect(client.calls).toBe(1);
  });

  it('gives up on a refused method', async () => {
    const f = fakeFetch([{ status: 403, body: 'Method not allowed' }]);
    const client = createRpc({ url: '/api/rpc', limiter, fetch: f.doFetch, retry: noWait });
    await expect(client.call('sendTransaction', [])).rejects.toMatchObject({ status: 403 });
  });
});
