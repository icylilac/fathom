/**
 * Parsers from CoinGecko onchain JSON to Fathom's types. CoinGecko sends most numbers as
 * strings and uses null for unknowns; we keep null as null rather than pretending it's zero.
 */
import type { TokenInfo, TokenMarket } from './types.ts';

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

type Attrs = Record<string, unknown>;
interface One {
  data?: { attributes?: Attrs };
}

function attrs(json: unknown): Attrs {
  const a = (json as One)?.data?.attributes;
  if (!a) throw new Error('Unexpected CoinGecko response: missing data.attributes');
  return a;
}

export function parseToken(json: unknown): TokenMarket {
  const a = attrs(json);
  const volume = a.volume_usd as Attrs | undefined;
  return {
    address: String(a.address),
    name: String(a.name ?? ''),
    symbol: String(a.symbol ?? ''),
    decimals: num(a.decimals) ?? 0,
    image: typeof a.image_url === 'string' && a.image_url !== 'missing.png' ? a.image_url : null,
    priceUsd: num(a.price_usd),
    fdvUsd: num(a.fdv_usd),
    marketCapUsd: num(a.market_cap_usd),
    totalSupply: num(a.normalized_total_supply),
    volume24hUsd: num(volume?.h24),
    liquidityUsd: num(a.total_reserve_in_usd),
  };
}

export function parseInfo(json: unknown): TokenInfo {
  const a = attrs(json);
  const holders = (a.holders ?? {}) as Attrs;
  const d = (holders.distribution_percentage ?? {}) as Attrs;
  return {
    holdersCount: num(holders.count),
    distribution: { top10: num(d.top_10), next10: num(d['11_20']), next20: num(d['21_40']), rest: num(d.rest) },
    gtScore: num(a.gt_score),
    categories: Array.isArray(a.categories) ? a.categories.map(String) : [],
  };
}
