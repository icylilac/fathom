/**
 * Trending Solana tokens, read from CoinGecko's `trending_pools`.
 *
 * The endpoint ranks pools, not tokens, so one token can appear in several pools, and a pool
 * can list the token as its quote side (SOL / TOKEN). Fathom wants tokens: it takes the side
 * that isn't SOL or a dollar stablecoin, keeps each token's highest-ranked pool, and drops the rest.
 */
import type { CgClient } from '../cg/client.ts';
import { num } from '../cg/parse.ts';

/** Windows CoinGecko ranks trending pools over. */
export const DURATIONS = ['1h', '6h', '24h'] as const;
export type Duration = (typeof DURATIONS)[number];

/** Quote-side tokens: they trend because everything trades against them. */
export const QUOTE_MINTS = new Set([
  'So11111111111111111111111111111111111111112', // wrapped SOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
]);

export interface TrendingToken {
  /** 1 for the top trending token, after duplicates are dropped. */
  rank: number;
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  /** The pool it trends in, and that pool's numbers. */
  pool: { address: string; name: string; dex: string; createdAt: number | null; reserveUsd: number | null };
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  /** Percent price change in the pool over each window. */
  change: { h1: number | null; h6: number | null; h24: number | null };
  volume24hUsd: number | null;
  /** Buys plus sells in the pool over 24 hours. */
  trades24h: number | null;
}

type Attrs = Record<string, unknown>;
interface Ref {
  data?: { id?: string };
}
interface PoolJson {
  attributes?: Attrs;
  relationships?: { base_token?: Ref; quote_token?: Ref; dex?: Ref };
}
interface TokenJson {
  id?: string;
  attributes?: Attrs;
}

const mintOf = (ref: Ref | undefined) => ref?.data?.id?.replace(/^solana_/, '') ?? null;

function trades(t: unknown): number | null {
  const w = t as { buys?: unknown; sells?: unknown } | undefined;
  const buys = num(w?.buys);
  const sells = num(w?.sells);
  return buys === null && sells === null ? null : (buys ?? 0) + (sells ?? 0);
}

export function parseTrending(json: unknown): TrendingToken[] {
  const body = json as { data?: PoolJson[]; included?: TokenJson[] };
  const tokens = new Map<string, Attrs>();
  for (const t of body.included ?? []) if (t.id && t.attributes) tokens.set(t.id.replace(/^solana_/, ''), t.attributes);

  const out: TrendingToken[] = [];
  const seen = new Set<string>();
  for (const p of body.data ?? []) {
    const a = p.attributes ?? {};
    const base = mintOf(p.relationships?.base_token);
    const quote = mintOf(p.relationships?.quote_token);
    // Take the side that isn't SOL or a stablecoin; a pool of two quote tokens has nothing to rank.
    const side = base && !QUOTE_MINTS.has(base) ? 'base' : quote && !QUOTE_MINTS.has(quote) ? 'quote' : null;
    if (!side) continue;
    const mint = (side === 'base' ? base : quote)!;
    if (seen.has(mint)) continue;
    seen.add(mint);

    const t = tokens.get(mint) ?? {};
    const change = (a.price_change_percentage ?? {}) as Attrs;
    const volume = (a.volume_usd ?? {}) as Attrs;
    const txs = (a.transactions ?? {}) as Attrs;
    const created = typeof a.pool_created_at === 'string' ? Date.parse(a.pool_created_at) : NaN;
    const image = typeof t.image_url === 'string' && t.image_url !== 'missing.png' ? t.image_url : null;
    // Pool-level change and FDV are quoted for the base token; on the quote side they don't apply.
    const onBase = side === 'base';
    out.push({
      rank: out.length + 1,
      mint,
      symbol: String(t.symbol ?? (String(a.name ?? '').split(' / ')[onBase ? 0 : 1] ?? '')),
      name: String(t.name ?? t.symbol ?? ''),
      image,
      pool: {
        address: String(a.address ?? ''),
        name: String(a.name ?? ''),
        dex: mintOf(p.relationships?.dex) ?? '',
        createdAt: Number.isFinite(created) ? created : null,
        reserveUsd: num(a.reserve_in_usd),
      },
      priceUsd: num(onBase ? a.base_token_price_usd : a.quote_token_price_usd),
      fdvUsd: onBase ? num(a.fdv_usd) : null,
      marketCapUsd: onBase ? num(a.market_cap_usd) : null,
      change: onBase ? { h1: num(change.h1), h6: num(change.h6), h24: num(change.h24) } : { h1: null, h6: null, h24: null },
      volume24hUsd: num(volume.h24),
      trades24h: trades(txs.h24),
    });
  }
  return out;
}

export interface FetchTrendingOptions {
  duration?: Duration;
  /** Tokens wanted. Default 20. */
  limit?: number;
  /** Page cap, 20 pools a page. Default 3: duplicates rarely eat more than a page. */
  maxPages?: number;
}

/** Trending tokens for a window, paging until `limit` distinct tokens are found. */
export async function fetchTrending(client: CgClient, opts: FetchTrendingOptions = {}): Promise<TrendingToken[]> {
  const { duration = '6h', limit = 20, maxPages = 3 } = opts;
  const pools: PoolJson[] = [];
  const included: TokenJson[] = [];
  let list: TrendingToken[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const json = await client.get<{ data?: PoolJson[]; included?: TokenJson[] }>('onchain/networks/solana/trending_pools', {
      duration,
      include: 'base_token,quote_token',
      page,
    });
    pools.push(...(json.data ?? []));
    included.push(...(json.included ?? []));
    list = parseTrending({ data: pools, included });
    // A short page is the last one.
    if (list.length >= limit || (json.data?.length ?? 0) < 20) break;
  }
  return list.slice(0, limit);
}
