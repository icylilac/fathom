/**
 * Token search, read from CoinGecko's `onchain/search/pools`.
 *
 * The endpoint finds pools, so the same token comes back once per pool it trades in. Fathom wants
 * one hit per token: it takes the side of each pool that isn't SOL or a dollar stablecoin, adds up
 * the liquidity across that token's pools, and puts exact symbol matches first, then the deepest.
 * Deep liquidity is the best cheap signal that a hit is the real token and not a copy with the same name.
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

  const q = query.trim().toLowerCase();
  const exact = (h: SearchHit) => (q !== '' && h.symbol.toLowerCase() === q ? 1 : 0);
  return [...hits.values()].sort((x, y) => exact(y) - exact(x) || y.liquidityUsd - x.liquidityUsd).map(({ best: _best, ...hit }) => hit);
}
