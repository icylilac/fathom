/**
 * Token search, read from CoinGecko's `onchain/search/pools`.
 *
 * The endpoint finds pools, so the same token comes back once per pool it trades in. Fathom wants
 * one hit per token: it takes the side of each pool that isn't SOL or a dollar stablecoin, adds up
 * the liquidity across that token's pools, and puts exact symbol matches first, then the most traded.
 *
 * "Most traded" is the geometric mean of liquidity and 24h volume. Liquidity alone is easy to fake:
 * a copy of BONK can seed one pool with $1.7M that nobody trades. Volume alone favours wash trading
 * in shallow pools. A token needs both to rank, which the real one has.
 */
import { num } from '../cg/parse.ts';
import { QUOTE_MINTS } from '../board/trending.ts';

export interface SearchHit {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  priceUsd: number | null;
  /** Percent price change over 24 hours, from the token's deepest pool. */
  change24h: number | null;
  marketCapUsd: number | null;
  fdvUsd: number | null;
  /** Liquidity summed over every pool the search found for the token. */
  liquidityUsd: number;
  volume24hUsd: number;
  pools: number;
}

type Attrs = Record<string, unknown>;
interface Ref {
  data?: { id?: string };
}
interface PoolJson {
  attributes?: Attrs;
  relationships?: { base_token?: Ref; quote_token?: Ref };
}
interface TokenJson {
  id?: string;
  attributes?: Attrs;
}

/** Liquidity and volume together: high only when both are. */
export function activity(h: Pick<SearchHit, 'liquidityUsd' | 'volume24hUsd'>): number {
  return Math.sqrt(Math.max(0, h.liquidityUsd) * Math.max(0, h.volume24hUsd));
}

const mintOf = (ref: Ref | undefined) => ref?.data?.id?.replace(/^solana_/, '') ?? null;

interface Acc extends SearchHit {
  /** Liquidity of the deepest pool so far: its price and change win. */
  best: number;
}

export function parseSearch(json: unknown, query = ''): SearchHit[] {
  const body = (json ?? {}) as { data?: PoolJson[]; included?: TokenJson[] };
  const tokens = new Map<string, Attrs>();
  for (const t of body.included ?? []) if (t.id && t.attributes) tokens.set(t.id.replace(/^solana_/, ''), t.attributes);

  const hits = new Map<string, Acc>();
  for (const p of body.data ?? []) {
    const a = p.attributes ?? {};
    const base = mintOf(p.relationships?.base_token);
    const quote = mintOf(p.relationships?.quote_token);
    const side = base && !QUOTE_MINTS.has(base) ? 'base' : quote && !QUOTE_MINTS.has(quote) ? 'quote' : null;
    if (!side) continue;
    const mint = (side === 'base' ? base : quote)!;
    const onBase = side === 'base';
    const t = tokens.get(mint) ?? {};
    const reserve = num(a.reserve_in_usd) ?? 0;
    const volume = num((a.volume_usd as Attrs | undefined)?.h24) ?? 0;
    const price = num(onBase ? a.base_token_price_usd : a.quote_token_price_usd);
    const change = onBase ? num((a.price_change_percentage as Attrs | undefined)?.h24) : null;

    const prev = hits.get(mint);
    if (!prev) {
      const image = typeof t.image_url === 'string' && t.image_url !== 'missing.png' ? t.image_url : null;
      hits.set(mint, {
        mint,
        symbol: String(t.symbol ?? String(a.name ?? '').split(' / ')[onBase ? 0 : 1] ?? '').trim(),
        name: String(t.name ?? t.symbol ?? ''),
        image,
        priceUsd: price,
        change24h: change,
        marketCapUsd: onBase ? num(a.market_cap_usd) : null,
        fdvUsd: onBase ? num(a.fdv_usd) : null,
        liquidityUsd: reserve,
        volume24hUsd: volume,
        pools: 1,
        best: reserve,
      });
      continue;
    }
    prev.liquidityUsd += reserve;
    prev.volume24hUsd += volume;
    prev.pools += 1;
    if (reserve > prev.best) {
      prev.best = reserve;
      if (price !== null) prev.priceUsd = price;
      if (change !== null) prev.change24h = change;
      if (onBase) {
        prev.marketCapUsd = num(a.market_cap_usd) ?? prev.marketCapUsd;
        prev.fdvUsd = num(a.fdv_usd) ?? prev.fdvUsd;
      }
    }
  }

  // Some tokens list their symbol with the $ ("$WIF"); either way, "wif" and "$wif" match it exactly.
  const bare = (s: string) => s.trim().replace(/^\$/, '').toLowerCase();
  const q = bare(query);
  const exact = (h: SearchHit) => (q !== '' && bare(h.symbol) === q ? 1 : 0);
  return [...hits.values()].sort((x, y) => exact(y) - exact(x) || activity(y) - activity(x)).map(({ best: _best, ...hit }) => hit);
}
