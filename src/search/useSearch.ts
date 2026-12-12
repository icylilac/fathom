/**
 * Live search as the visitor types: waits for a pause, then asks CoinGecko. An answer that comes
 * back after the text has changed is dropped, so a slow "bo" can't overwrite "bonk".
 */
import { useEffect, useState } from 'react';
import { cg } from '../cg/client.ts';
import type { SearchHit } from './parse.ts';
import { classify, searchTokens } from './query.ts';

/** Pause after the last key before a search goes out. */
export const DEBOUNCE_MS = 280;

export type SearchState =
  | { status: 'idle' }
  | { status: 'address'; mint: string }
  | { status: 'loading'; query: string; hits: readonly SearchHit[] }
  | { status: 'ready'; query: string; hits: readonly SearchHit[] }
  | { status: 'error'; query: string; message: string };

export function searchError(err: unknown): string {
  const status = (err as { status?: number }).status;
  return status === 429 ? 'Searching too fast for CoinGecko. Try again in a moment.' : 'Search is not answering. Paste the token address instead.';
}

export function useSearch(text: string): SearchState {
  const intent = classify(text);
  const query = intent.kind === 'name' ? intent.query : null;
  const [state, setState] = useState<SearchState>({ status: 'idle' });

  useEffect(() => {
    if (query === null) return;
    let live = true;
    // Keep the last hits on screen while the next search runs, so the list doesn't flash empty.
    setState((s) => ({ status: 'loading', query, hits: s.status === 'ready' || s.status === 'loading' ? s.hits : [] }));
    const t = setTimeout(() => {
      searchTokens(cg, query).then(
        (hits) => live && setState({ status: 'ready', query, hits }),
        (err) => live && setState({ status: 'error', query, message: searchError(err) }),
      );
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [query]);

  if (intent.kind === 'address') return { status: 'address', mint: intent.mint };
  if (query === null) return { status: 'idle' };
  return state;
}
