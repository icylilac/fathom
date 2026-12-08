/**
 * Loads everything the token view needs and runs the cost-basis engine on it.
 *
 * Budget: token + holders + traders + OHLCV is 4 calls; the tape is up to `maxPages` more.
 * Top holders and top traders are Beta endpoints and top traders 404s for tokens created
 * before Sep 2023, so both are optional: the analysis degrades, it doesn't fail.
 */
import { buildBook, type Book, type BookOptions } from '../basis/book.ts';
import type { CgClient } from '../cg/client.ts';
import { parseOhlcv, parseTopHolders, parseTopTraders, parseToken } from '../cg/parse.ts';
import { fetchTape } from '../cg/trades.ts';
import type { Candle, Holder, TokenMarket, Trade, Trader } from '../cg/types.ts';

export interface LoadOptions extends BookOptions {
  /** Tape window in days, at most 30. Default 30. */
  days?: number;
  /** Tape page cap (100 trades a page). Default 25. */
  maxPages?: number;
  /** Skip trades below this USD value. Default $10: they barely move the supply-weighted line. */
  minTradeUsd?: number;
  /** Top holders to ask for. Default 40. */
  holders?: number;
  /** Fetch 4-hour candles for the chart. Default true; the board draws no chart and skips them. */
  candles?: boolean;
  /** Fixed "now" in unix seconds, for tests. */
  now?: number;
  onProgress?: (step: Progress) => void;
}

export type Progress = { stage: 'market' } | { stage: 'tape'; pages: number; trades: number; maxPages: number } | { stage: 'done' };

export interface TapeSummary {
  trades: number;
  pages: number;
  /** True when the page cap stopped us before the window ran out. */
  truncated: boolean;
  /** The window asked for, in unix seconds. */
  from: number;
  to: number;
  /** Oldest and newest trade actually seen, in ms, or null for an empty tape. */
  oldest: number | null;
  newest: number | null;
  minTradeUsd: number;
}

export interface Analysis extends Book {
  token: TokenMarket;
  candles: Candle[];
  tape: TapeSummary;
  sources: { holders: number | null; traders: number | null };
  /** The raw lists, kept so a wallet can be looked up later; null when the endpoint 404'd. */
  holders: Holder[] | null;
  traders: Trader[] | null;
  /** The tape as fetched, so one wallet's trades can be replayed on their own. */
  trades: Trade[];
  /** CoinGecko calls this analysis spent. */
  calls: number;
}

const NET = 'onchain/networks/solana';

/** Resolves to null on a 404 (endpoint not available for this token); rethrows anything else. */
async function optional<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }
}

export async function loadAnalysis(client: CgClient, mint: string, opts: LoadOptions = {}): Promise<Analysis> {
  const { days = 30, maxPages = 25, minTradeUsd = 10, holders: holderCount = 40, candles: withCandles = true, onProgress } = opts;
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const from = now - Math.min(30, Math.max(1, days)) * 86400;
  const before = client.calls;
  const base = `${NET}/tokens/${mint}`;

  onProgress?.({ stage: 'market' });
  const [tokenJson, holdersJson, tradersJson, ohlcvJson] = await Promise.all([
    client.get(base),
    optional(client.get(`${base}/top_holders`, { holders: holderCount, include_pnl_details: true })),
    optional(client.get(`${base}/top_traders`, { traders: 50 })),
    withCandles ? optional(client.get(`${base}/ohlcv/hour`, { aggregate: 4, limit: 180 })) : null,
  ]);
  const token = parseToken(tokenJson);
  const holders: Holder[] | null = holdersJson ? parseTopHolders(holdersJson) : null;
  const traders: Trader[] | null = tradersJson ? parseTopTraders(tradersJson) : null;
  const candles = ohlcvJson ? parseOhlcv(ohlcvJson) : [];

  const tape = await fetchTape(client, mint, {
    from,
    to: now,
    maxPages,
    minUsd: minTradeUsd > 0 ? minTradeUsd : undefined,
    onPage: (pages, trades) => onProgress?.({ stage: 'tape', pages, trades, maxPages }),
  });

  const times = tape.trades.map((t) => t.timestamp).filter(Number.isFinite);
  const book = buildBook({ trades: tape.trades, holders, traders, priceUsd: token.priceUsd, totalSupply: token.totalSupply }, opts);
  onProgress?.({ stage: 'done' });

  return {
    ...book,
    token,
    candles,
    tape: {
      trades: tape.trades.length,
      pages: tape.pages,
      truncated: tape.truncated,
      from,
      to: now,
      oldest: times.length ? Math.min(...times) : null,
      newest: times.length ? Math.max(...times) : null,
      minTradeUsd,
    },
    sources: { holders: holders?.length ?? null, traders: traders?.length ?? null },
    holders,
    traders,
    trades: tape.trades,
    calls: client.calls - before,
  };
}
