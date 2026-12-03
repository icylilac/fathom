/**
 * CoinGecko proxy (Vercel Edge Function).
 *
 * `/api/cg/<path>?<query>` is rewritten by vercel.json to `/api/cg?path=<path>&<query>`
 * and forwarded with the API key added here, on the server. The browser never sees the key.
 * Only GET requests to the allow-list in _policy.ts are forwarded. The import has no ".ts"
 * extension because the Vercel Edge bundler cannot resolve one.
 */
import { edgeTtl, isAllowed, normalisePath } from './_policy';

export const config = { runtime: 'edge' };

declare const process: { env: Record<string, string | undefined> };

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET' } });

  const url = new URL(req.url);
  const path = normalisePath(url.searchParams.get('path') ?? '');
  url.searchParams.delete('path');
  if (!isAllowed(path)) return new Response('Not found', { status: 404 });

  const key = process.env.COINGECKO_API_KEY;
  if (!key) return new Response('COINGECKO_API_KEY is not set', { status: 500 });

  const demo = process.env.COINGECKO_PLAN === 'demo';
  const origin = demo ? 'https://api.coingecko.com' : 'https://pro-api.coingecko.com';
  const query = url.searchParams.toString();
  const upstream = await fetch(`${origin}/api/v3/${path}${query ? `?${query}` : ''}`, {
    headers: { accept: 'application/json', [demo ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key']: key },
  });

  const ttl = edgeTtl(path);
  const headers: Record<string, string> = {
    'content-type': upstream.headers.get('content-type') ?? 'application/json',
    // Share good answers at the edge; never cache errors, so a rate-limit blip doesn't stick.
    'cache-control': upstream.ok ? `public, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}` : 'no-store',
  };
  const retryAfter = upstream.headers.get('retry-after');
  if (retryAfter) headers['retry-after'] = retryAfter;

  return new Response(upstream.body, { status: upstream.status, headers });
}
