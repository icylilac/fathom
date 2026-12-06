/** `&exit=buy&size=5000` in the URL, so a cheapest-exit view can be linked and reloaded. */
import type { Side } from '../exit/quote.ts';

export interface ExitParams {
  side: Side;
  /** Trade size in USD, or null for the panel's default. */
  sizeUsd: number | null;
}

/** Largest size the URL accepts: beyond this nothing on a long-tail token fills. */
export const MAX_SIZE_USD = 100_000_000;

export function readExit(search: string): ExitParams {
  const q = new URLSearchParams(search);
  const size = Number(q.get('size'));
  return {
    side: q.get('exit') === 'buy' ? 'buy' : 'sell',
    sizeUsd: Number.isFinite(size) && size > 0 && size <= MAX_SIZE_USD ? size : null,
  };
}

/** The query string with the exit parameters set, leaving out the defaults (sell, no size). */
export function withExit(search: string, p: ExitParams): string {
  const q = new URLSearchParams(search);
  if (p.side === 'buy') q.set('exit', 'buy');
  else q.delete('exit');
  if (p.sizeUsd !== null) q.set('size', String(Math.round(p.sizeUsd * 100) / 100));
  else q.delete('size');
  return q.size ? `?${q}` : '';
}

/** Rewrites the address bar without a history entry: changing the size isn't a navigation. */
export function replaceExit(p: ExitParams) {
  const next = `${window.location.pathname}${withExit(window.location.search, p)}`;
  if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, '', next);
}
