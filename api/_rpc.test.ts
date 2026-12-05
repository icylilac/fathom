import { describe, expect, it } from 'vitest';
import { DEFAULT_RPC_URL, forwardRpc as forward } from './_rpcPolicy.ts';

const SIG = '49AA6SLEJBk9DUWBx8r7wFgmNAMtczR2niwE5LTjU88hTQtksBd9kdGaT43QP8jG5v5f7zGLi3LJaLpFBM22gdKP';
const body = (method: string, params: unknown[]) => JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });

function upstream(status = 200, headers: Record<string, string> = {}) {
  const calls: Array<{ url: string; body: string }> = [];
  const doFetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: String(init.body) });
    return new Response('{"jsonrpc":"2.0","id":1,"result":null}', { status, headers: { 'content-type': 'application/json', ...headers } });
  }) as typeof fetch;
  return { calls, doFetch };
}

const post = (b: string) => new Request('https://fathom.test/api/rpc', { method: 'POST', body: b });

describe('the RPC proxy', () => {
  it('forwards an allowed call to the configured node', async () => {
    const up = upstream();
    const res = await forward(post(body('getTransaction', [SIG])), { SOLANA_RPC_URL: 'https://rpc.example/?api-key=secret' }, up.doFetch);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(up.calls).toHaveLength(1);
    expect(up.calls[0]!.url).toBe('https://rpc.example/?api-key=secret');
    expect(JSON.parse(up.calls[0]!.body).method).toBe('getTransaction');
  });

  it('falls back to public mainnet', async () => {
    const up = upstream();
    await forward(post(body('getTransaction', [SIG])), {}, up.doFetch);
    expect(up.calls[0]!.url).toBe(DEFAULT_RPC_URL);
  });

  it('refuses GET, other methods and oversized bodies without calling upstream', async () => {
    const up = upstream();
    expect((await forward(new Request('https://fathom.test/api/rpc'), {}, up.doFetch)).status).toBe(405);
    expect((await forward(post(body('sendTransaction', ['AAAA'])), {}, up.doFetch)).status).toBe(403);
    const big = new Request('https://fathom.test/api/rpc', { method: 'POST', body: 'x', headers: { 'content-length': '999999' } });
    expect((await forward(big, {}, up.doFetch)).status).toBe(413);
    expect(up.calls).toHaveLength(0);
  });

  it('passes a rate limit through with its Retry-After', async () => {
    const up = upstream(429, { 'retry-after': '3' });
    const res = await forward(post(body('getTransaction', [SIG])), {}, up.doFetch);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('3');
  });
});
