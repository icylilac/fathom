/**
 * CoinGecko client: one GET path for every endpoint, with the shared rate limiter,
 * retry on 429/5xx and the per-endpoint cache.
 *
 * In the browser it calls `/api/cg/...`, and the proxy adds the key. Scripts running in Node
 * can point it straight at pro-api.coingecko.com with the key in headers (never in the app bundle).
 */
import { edgeTtl } from '../../api/_policy.ts';
import { cached } from '../lib/cache.ts';
import { cgLimiter, type Limiter } from '../lib/limiter.ts';
import { HttpError, parseRetryAfter, withRetry } from '../lib/retry.ts';

export type Query = Record<string, string | number | boolean | undefined>;

export interface ClientOptions {
  /** `/api/cg` in the app, `https://pro-api.coingecko.com/api/v3` in scripts. */
  baseUrl: string;
  headers?: Record<string, string>;
  limiter?: Limiter;
  fetch?: typeof fetch;
  /** Set false in scripts that must see fresh data on every call. */
  cache?: boolean;
}

export interface CgClient {
  get<T>(path: string, query?: Query): Promise<T>;
  /** Calls made through this client, for credit accounting. */
  readonly calls: number;
}

export function buildUrl(baseUrl: string, path: string, query: Query = {}): string {
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}${qs ? `?${qs}` : ''}`;
}

export function createClient({ baseUrl, headers = {}, limiter = cgLimiter, fetch: doFetch = fetch, cache = true }: ClientOptions): CgClient {
  let calls = 0;

  async function load<T>(url: string): Promise<T> {
    return withRetry(() =>
      limiter.run(async () => {
        calls++;
        const res = await doFetch(url, { headers: { accept: 'application/json', ...headers } });
        if (!res.ok) {
          throw new HttpError(res.status, `CoinGecko ${res.status} for ${url.replace(/\?.*$/, '')}`, parseRetryAfter(res.headers.get('retry-after')));
        }
        return (await res.json()) as T;
      }),
    );
  }

  return {
    get<T>(path: string, query?: Query): Promise<T> {
      const url = buildUrl(baseUrl, path, query);
      return cache ? cached(url, edgeTtl(path) * 1000, () => load<T>(url)) : load<T>(url);
    },
    get calls() {
      return calls;
    },
  };
}

/** The app's client: goes through the proxy, so no key is ever in the browser. */
export const cg = createClient({ baseUrl: '/api/cg' });
