/**
 * A small Solana JSON-RPC client: one POST per call, through the shared limiter, with retry on
 * rate limits. In the browser it posts to `/api/rpc`, which forwards only read-only methods;
 * scripts can point it straight at an RPC URL.
 */
import { createLimiter, type Limiter } from '../lib/limiter.ts';
import { HttpError, parseRetryAfter, withRetry, type RetryOptions } from '../lib/retry.ts';

export class RpcError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = 'RpcError';
    this.code = code;
  }
}

export interface RpcOptions {
  /** `/api/rpc` in the app, an RPC URL in scripts. */
  url: string;
  limiter?: Limiter;
  fetch?: typeof fetch;
  retry?: RetryOptions;
}

export interface RpcClient {
  call<T>(method: string, params: unknown[]): Promise<T>;
  /** Calls made through this client, for reporting how much work a lookup took. */
  readonly calls: number;
}

/**
 * Public mainnet allows about 40 calls per method per 10 seconds from one IP and answers 429
 * past that. Three a second with two in flight stays under it.
 */
export const rpcLimiter = createLimiter({ perMinute: 180, concurrency: 2 });

export function createRpc({ url, limiter = rpcLimiter, fetch: doFetch = fetch, retry = { baseMs: 1500, attempts: 5 } }: RpcOptions): RpcClient {
  let calls = 0;
  let id = 0;

  async function once<T>(method: string, params: unknown[]): Promise<T> {
    calls++;
    const res = await doFetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    });
    if (!res.ok) throw new HttpError(res.status, `RPC ${res.status} for ${method}`, parseRetryAfter(res.headers.get('retry-after')));
    const body = (await res.json()) as { result?: T; error?: { code?: number; message?: string } };
    if (body.error) {
      const code = body.error.code ?? 0;
      // Some nodes report a rate limit inside a 200 response; treat it like the HTTP one so it is retried.
      if (code === 429) throw new HttpError(429, `RPC rate limit for ${method}`);
      throw new RpcError(code, body.error.message ?? `RPC error ${code}`);
    }
    return body.result as T;
  }

  return {
    call<T>(method: string, params: unknown[]): Promise<T> {
      return withRetry(() => limiter.run(() => once<T>(method, params)), retry);
    },
    get calls() {
      return calls;
    },
  };
}

/** The app's client: goes through the proxy, so an RPC key is never in the browser. */
export const rpc = createRpc({ url: '/api/rpc' });
