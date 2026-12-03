/**
 * Pages through `trades/range` (100 trades a page, cursor-based) for a time window.
 * Fathom rebuilds per-wallet average cost from this tape when top holders lack PnL data.
 */
import type { CgClient } from './client.ts';
import { parseTrades } from './parse.ts';
import type { Trade } from './types.ts';

export interface TapeOptions {
  /** Unix seconds. CoinGecko allows windows up to 30 days. */
  from: number;
  to: number;
  /** Hard stop on pages, so one busy token can't spend the credit budget. */
  maxPages?: number;
  /** Skip dust trades below this USD value (server-side filter). */
  minUsd?: number;
  onPage?: (page: number, total: number) => void;
}

export interface Tape {
  trades: Trade[];
  pages: number;
  /** True when we stopped at maxPages before the window was exhausted. */
  truncated: boolean;
}

export const MAX_WINDOW_SECONDS = 30 * 24 * 3600;

export async function fetchTape(client: CgClient, mint: string, opts: TapeOptions): Promise<Tape> {
  const { from, to, maxPages = 30, minUsd, onPage } = opts;
  if (!(from < to)) throw new Error('Invalid window: from must be earlier than to');
  if (to - from > MAX_WINDOW_SECONDS) throw new Error('Invalid window: CoinGecko allows at most 30 days');

  const trades: Trade[] = [];
  let cursor: string | null = null;
  let pages = 0;
  do {
    const json = await client.get(`onchain/networks/solana/tokens/${mint}/trades/range`, {
      from,
      to,
      cursor: cursor ?? undefined,
      trade_volume_in_usd_greater_than: minUsd,
    });
    const page = parseTrades(json, mint);
    trades.push(...page.trades);
    cursor = page.nextCursor;
    pages++;
    onPage?.(pages, trades.length);
  } while (cursor && pages < maxPages);

  return { trades, pages, truncated: Boolean(cursor) };
}
