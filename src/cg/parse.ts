/**
 * Parsers from CoinGecko onchain JSON to Fathom's types. CoinGecko sends most numbers as
 * strings and uses null for unknowns; we keep null as null rather than pretending it's zero.
 */
import type { Holder, TokenInfo, TokenMarket, Trade, Trader } from './types.ts';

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

export function parseTopHolders(json: unknown): Holder[] {
  const list = (attrs(json).holders ?? []) as Attrs[];
  return list.map((h) => ({
    rank: num(h.rank) ?? 0,
    address: String(h.address),
    label: typeof h.label === 'string' ? h.label : null,
    amount: num(h.amount) ?? 0,
    pct: num(h.percentage) ?? 0,
    valueUsd: num(h.value),
    avgBuyUsd: num(h.average_buy_price_usd),
    unrealizedPnlUsd: num(h.unrealized_pnl_usd),
    realizedPnlUsd: num(h.realized_pnl_usd),
  }));
}

export function parseTopTraders(json: unknown): Trader[] {
  const list = (attrs(json).traders ?? []) as Attrs[];
  return list.map((t) => ({
    address: String(t.address),
    avgBuyUsd: num(t.average_buy_price_usd),
    avgSellUsd: num(t.average_sell_price_usd),
    balance: num(t.token_balance),
    boughtAmount: num(t.total_buy_token_amount) ?? 0,
    soldAmount: num(t.total_sell_token_amount) ?? 0,
    boughtUsd: num(t.total_buy_usd) ?? 0,
    soldUsd: num(t.total_sell_usd) ?? 0,
    realizedPnlUsd: num(t.realized_pnl_usd),
    unrealizedPnlUsd: num(t.unrealized_pnl_usd),
  }));
}

interface Many {
  data?: Array<{ attributes?: Attrs }>;
  meta?: { next_cursor?: string | null };
}

/**
 * Trades for one token. CoinGecko's `kind` is relative to the pool's base token, so we
 * work out the side ourselves: the wallet bought `mint` if it received it, sold if it sent it.
 */
export function parseTrades(json: unknown, mint: string): { trades: Trade[]; nextCursor: string | null } {
  const body = json as Many;
  const trades: Trade[] = [];
  for (const row of body.data ?? []) {
    const a = row.attributes ?? {};
    const received = a.to_token_address === mint;
    const sent = a.from_token_address === mint;
    if (!received && !sent) continue;
    const amount = num(received ? a.to_token_amount : a.from_token_amount);
    const priceUsd = num(received ? a.price_to_in_usd : a.price_from_in_usd);
    if (amount === null || priceUsd === null || amount <= 0) continue;
    trades.push({
      timestamp: Date.parse(String(a.block_timestamp)),
      txHash: String(a.tx_hash),
      wallet: String(a.tx_from_address),
      side: received ? 'buy' : 'sell',
      amount,
      priceUsd,
      valueUsd: num(a.volume_in_usd) ?? amount * priceUsd,
      pool: String(a.pool_address ?? ''),
      dex: String(a.pool_dex ?? ''),
    });
  }
  return { trades, nextCursor: body.meta?.next_cursor ?? null };
}
