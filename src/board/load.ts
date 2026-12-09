/**
 * Loads the Underwater Board: the trending list, then a quick analysis of each token.
 *
 * A quick analysis is the token view's engine on a lighter budget: no candles and at most
 * `maxPages` tape pages, so 3 + maxPages calls a token (8 by default) instead of 29. Twenty
 * tokens cost about 160 calls, well inside the shared limiter's 400 a minute. Tokens load a
 * few at a time and each row is reported as soon as it lands, so the board fills in live.
 * One token failing marks its row; it never fails the board.
 */
import { loadAnalysis } from '../analysis/load.ts';
import type { CgClient } from '../cg/client.ts';
import { boardRow, type BoardRow } from './row.ts';
import { fetchTrending, type Duration, type TrendingToken } from './trending.ts';

export type Entry =
  | { status: 'pending'; token: TrendingToken }
  | { status: 'ready'; token: TrendingToken; row: BoardRow }
  | { status: 'failed'; token: TrendingToken; httpStatus: number | null };

export interface BoardOptions {
  duration?: Duration;
  /** Tokens on the board. Default 20. */
  limit?: number;
  /** Tape pages per token. Default 5. */
  maxPages?: number;
  /** Tokens analysed at once. Default 6: each one pages its tape in turn, so parallel tokens are what make it quick. */
  concurrency?: number;
  /** Called with every entry after each change, in trending order. */
  onUpdate?: (entries: readonly Entry[]) => void;
  /** Stop starting new tokens once this returns true, e.g. when the page is left. */
  cancelled?: () => boolean;
  now?: number;
}

export const QUICK = { maxPages: 5, candles: false } as const;

export async function loadBoard(client: CgClient, opts: BoardOptions = {}): Promise<Entry[]> {
  const { duration = '6h', limit = 20, maxPages = QUICK.maxPages, concurrency = 6, onUpdate, cancelled = () => false, now } = opts;
  const tokens = await fetchTrending(client, { duration, limit });
  const entries: Entry[] = tokens.map((token) => ({ status: 'pending', token }));
  onUpdate?.([...entries]);

  let next = 0;
  async function worker() {
    while (next < tokens.length && !cancelled()) {
      const i = next++;
      const token = tokens[i]!;
      try {
        const a = await loadAnalysis(client, token.mint, { maxPages, candles: QUICK.candles, now });
        entries[i] = { status: 'ready', token, row: boardRow(token, a) };
      } catch (err) {
        entries[i] = { status: 'failed', token, httpStatus: (err as { status?: number }).status ?? null };
      }
      if (!cancelled()) onUpdate?.([...entries]);
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  return entries;
}

/** The rows that finished, for ranking. */
export function readyRows(entries: readonly Entry[]): BoardRow[] {
  return entries.flatMap((e) => (e.status === 'ready' ? [e.row] : []));
}
