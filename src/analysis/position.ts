/**
 * Loads one wallet's position in a token: its live balance from Solana RPC and its average buy
 * price from the best source available, recording which one was used.
 *
 *   1. CoinGecko's top holders or top traders, if they list the wallet with a buy price.
 *   2. Our replay of the token's trade tape, if the wallet traded in the window.
 *   3. Otherwise the wallet's own transactions, read from RPC within a budget and priced from
 *      the other side of each swap or from CoinGecko daily candles.
 *
 * Only the public key is used. Nothing is signed and nothing is sent.
 */
import { lookupWallet, type Listed } from '../basis/lookup.ts';
import type { Source } from '../basis/types.ts';
import type { CgClient } from '../cg/client.ts';
import { parseOhlcv } from '../cg/parse.ts';
import type { Candle } from '../cg/types.ts';
import { toFill } from '../solana/fills.ts';
import { fetchWalletHistory, type HistoryOptions, type WalletHistory } from '../solana/history.ts';
import { parseTokenAccounts, USD_MINTS, WSOL_MINT } from '../solana/parse.ts';
import { reconstruct, type Reconstruction } from '../solana/reconstruct.ts';
import type { RpcClient } from '../solana/rpc.ts';
import type { Analysis } from './load.ts';

/** Where a wallet's basis came from: a CoinGecko list, the tape, its own RPC history, or the user. */
export type BasisSource = Source | 'rpc' | 'manual';

export type PositionProgress = { stage: 'balance' } | { stage: 'history'; read: number; total: number } | { stage: 'prices' } | { stage: 'done' };

export interface PositionOptions extends Omit<HistoryOptions, 'onProgress'> {
  onProgress?: (p: PositionProgress) => void;
  /** Rebuild from RPC history even when a CoinGecko list or the tape knows the wallet, to check one against the other. */
  rebuild?: boolean;
}

export interface WalletPosition {
  wallet: string;
  /** Tokens held now, from RPC, across every token account for the mint. */
  balance: number;
  accounts: number;
  /** What CoinGecko's lists and the tape say about the wallet. */
  listed: Listed;
  avgBuyUsd: number | null;
  source: BasisSource | null;
  realizedUsd: number | null;
  /** Oldest buy seen in the wallet's own history, in ms. */
  firstBuy: number | null;
  /** Set when the basis was rebuilt from RPC history. */
  reconstruction: Reconstruction | null;
  history: Omit<WalletHistory, 'changes'> | null;
  calls: { rpc: number; cg: number };
}

type AnalysisPart = Pick<Analysis, 'token' | 'holders' | 'traders' | 'trades' | 'candles'>;

const NET = 'onchain/networks/solana';

/**
 * Daily candles for a token (or a pool, given `pools/<address>`), oldest first. CoinGecko returns
 * about six months a call, so older history takes more pages, up to `pages`. Empty when
 * CoinGecko has none.
 */
export async function dailyCandles(cg: CgClient, mint: string, pages = 3, target = `tokens/${mint}`): Promise<Candle[]> {
  let out: Candle[] = [];
  try {
    for (let i = 0; i < pages; i++) {
      const before = out[0]?.t;
      const page = parseOhlcv(await cg.get(`${NET}/${target}/ohlcv/day`, { limit: 1000, before_timestamp: before })).filter(
        (c) => before === undefined || c.t < before,
      );
      if (!page.length) break;
      out = [...page, ...out];
    }
    return out;
  } catch (err) {
    if ((err as { status?: number }).status === 404) return out;
    throw err;
  }
}

interface PoolRow {
  attributes?: { address?: string; reserve_in_usd?: string | number };
  relationships?: { base_token?: { data?: { id?: string } }; quote_token?: { data?: { id?: string } } };
}

/**
 * SOL's daily USD price from its deepest SOL/USDC or SOL/USDT pool. Asking for SOL's token
 * candles directly is not safe: CoinGecko picks SOL's "top" pool by reported reserves, and fake
 * pools with inflated reserves win that, so the candles are in some made-up token.
 */
export async function solCandles(cg: CgClient, pages = 3): Promise<Candle[]> {
  const json = await cg.get<{ data?: PoolRow[] }>(`${NET}/tokens/${WSOL_MINT}/pools`);
  const id = (m: string) => `solana_${m}`;
  const stable = new Set([...USD_MINTS].map(id));
  const pool = (json.data ?? [])
    .filter((p) => p.relationships?.base_token?.data?.id === id(WSOL_MINT) && stable.has(p.relationships?.quote_token?.data?.id ?? ''))
    .sort((a, b) => Number(b.attributes?.reserve_in_usd ?? 0) - Number(a.attributes?.reserve_in_usd ?? 0))[0];
  const address = pool?.attributes?.address;
  return address ? dailyCandles(cg, WSOL_MINT, pages, `pools/${address}`) : [];
}

/** Daily candles for older times, the analysis's 4-hour candles for the recent ones. */
export function joinCandles(daily: readonly Candle[], recent: readonly Candle[]): Candle[] {
  const from = recent[0]?.t ?? Infinity;
  return [...daily.filter((c) => c.t < from), ...recent];
}

export async function loadPosition(rpc: RpcClient, cg: CgClient, a: AnalysisPart, wallet: string, opts: PositionOptions = {}): Promise<WalletPosition> {
  const { onProgress, rebuild = false, ...historyOpts } = opts;
  const mint = a.token.address;
  const rpc0 = rpc.calls;
  const cg0 = cg.calls;
  const calls = () => ({ rpc: rpc.calls - rpc0, cg: cg.calls - cg0 });

  onProgress?.({ stage: 'balance' });
  const accounts = parseTokenAccounts(await rpc.call('getTokenAccountsByOwner', [wallet, { mint }, { encoding: 'jsonParsed', commitment: 'confirmed' }]));
  const balance = accounts.reduce((s, x) => s + x.amount, 0);
  const listed = lookupWallet(wallet, a);
  const base = { wallet, balance, accounts: accounts.length, listed, realizedUsd: listed.realizedUsd, firstBuy: null, reconstruction: null, history: null };

  if (!(balance > 0) || (listed.source !== null && !rebuild)) {
    onProgress?.({ stage: 'done' });
    return { ...base, avgBuyUsd: balance > 0 ? listed.avgBuyUsd : null, source: balance > 0 ? listed.source : null, calls: calls() };
  }

  const { changes, ...history } = await fetchWalletHistory(rpc, wallet, mint, accounts, {
    ...historyOpts,
    onProgress: (read, total) => onProgress?.({ stage: 'history', read, total }),
  });

  onProgress?.({ stage: 'prices' });
  const needsSol = changes.some((c) => toFill(c)?.quote === 'sol');
  const [daily, sol] = await Promise.all([dailyCandles(cg, mint), needsSol ? solCandles(cg) : Promise.resolve([])]);
  const r = reconstruct({ changes, reachedStart: history.reachedStart }, { token: joinCandles(daily, a.candles), sol }, wallet, balance);

  onProgress?.({ stage: 'done' });
  return {
    ...base,
    avgBuyUsd: r.avgBuyUsd,
    source: r.avgBuyUsd !== null ? 'rpc' : null,
    realizedUsd: listed.realizedUsd ?? (r.fills.some((f) => f.side === 'sell') ? r.realizedUsd : null),
    firstBuy: r.firstBuy,
    reconstruction: r,
    history,
    calls: calls(),
  };
}
