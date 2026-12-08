/** Loads the board for a trending window and re-renders as each token's row lands. */
import { useEffect, useState } from 'react';
import { loadBoard, type Entry } from '../board/load.ts';
import type { Duration } from '../board/trending.ts';
import { cg } from '../cg/client.ts';
import { errorMessage } from './useAnalysis.ts';

export type BoardState =
  | { status: 'listing' }
  | { status: 'error'; message: string }
  | { status: 'reading'; entries: readonly Entry[] }
  | { status: 'done'; entries: readonly Entry[]; readAt: number };

export function boardError(err: unknown): string {
  const status = (err as { status?: number }).status;
  if (status === 404) return 'CoinGecko has no trending list for Solana right now. Try another window.';
  return errorMessage(err).replace('analyse this token', 'load the trending list');
}

/** Tokens read so far and the total, for the progress line. */
export function boardProgress(entries: readonly Entry[]): { done: number; total: number } {
  return { done: entries.filter((e) => e.status !== 'pending').length, total: entries.length };
}

export function useBoard(duration: Duration, attempt = 0): BoardState {
  const [state, setState] = useState<BoardState>({ status: 'listing' });

  useEffect(() => {
    let live = true;
    setState({ status: 'listing' });
    loadBoard(cg, { duration, cancelled: () => !live, onUpdate: (entries) => live && setState({ status: 'reading', entries }) })
      .then((entries) => live && setState({ status: 'done', entries, readAt: Date.now() }))
      .catch((err: unknown) => live && setState({ status: 'error', message: boardError(err) }));
    return () => {
      live = false;
    };
  }, [duration, attempt]);

  return state;
}
