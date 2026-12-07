/**
 * Everything the verify page shows for one signature: the snapshot as written, and the checks
 * that need CoinGecko. Three CoinGecko calls at most: candles around the snapshot, candles since,
 * and today's price. They are optional: a check that can't run says so, the snapshot still shows.
 */
import type { CgClient } from '../cg/client.ts';
import { parseOhlcv, parseToken } from '../cg/parse.ts';
import type { Candle, TokenMarket } from '../cg/types.ts';
import type { RpcClient } from '../solana/rpc.ts';
import { priceMatch, sinceThen, timing, type PriceMatch, type SinceThen, type Timing } from './check.ts';
import { readSnapshot, type ReadResult } from './read.ts';

export type Verification =
  | Exclude<ReadResult, { status: 'found' }>
  | (Extract<ReadResult, { status: 'found' }> & {
      timing: Timing;
      price: PriceMatch;
      since: SinceThen;
      /** Today's token data, or null when CoinGecko couldn't be reached. */
      token: TokenMarket | null;
    });

const HOUR = 3600;
/** CoinGecko returns at most 1000 candles a call. */
const MAX_CANDLES = 1000;

async function optional<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch {
    return null;
  }
}

/** 15-minute candles from an hour before the snapshot to an hour after. */
export function aroundQuery(takenAt: number) {
  return { aggregate: 15, before_timestamp: takenAt + HOUR, limit: 8 };
}

/** Hourly candles since the snapshot when that fits in one call, daily ones after that. */
export function sinceQuery(takenAt: number, now: number): { period: 'hour' | 'day'; query: { aggregate: number; limit: number } } {
  const hours = Math.max(1, Math.ceil((now - takenAt) / HOUR) + 2);
  if (hours <= MAX_CANDLES) return { period: 'hour', query: { aggregate: 1, limit: hours } };
  return { period: 'day', query: { aggregate: 1, limit: Math.min(MAX_CANDLES, Math.ceil(hours / 24) + 1) } };
}

export async function verifySnapshot(rpc: RpcClient, cg: CgClient, signature: string, now = Math.floor(Date.now() / 1000)): Promise<Verification> {
  const read = await readSnapshot(rpc, signature);
  if (read.status !== 'found') return read;

  const s = read.snapshot;
  const base = `onchain/networks/solana/tokens/${s.mint}`;
  const since = sinceQuery(s.takenAt, now);
  const [aroundJson, sinceJson, tokenJson] = await Promise.all([
    optional(cg.get(`${base}/ohlcv/minute`, aroundQuery(s.takenAt))),
    optional(cg.get(`${base}/ohlcv/${since.period}`, since.query)),
    optional(cg.get(base)),
  ]);
  const around: Candle[] = aroundJson ? parseOhlcv(aroundJson) : [];
  const after: Candle[] = sinceJson ? parseOhlcv(sinceJson) : [];
  const token = tokenJson ? parseToken(tokenJson) : null;

  return {
    ...read,
    timing: timing(s.takenAt, read.blockTime),
    price: priceMatch(s.priceUsd, around, s.takenAt),
    since: sinceThen(s, token?.priceUsd ?? null, after),
    token,
  };
}
