/** `&at=0.0042` in the URL: the what-if price, so a "what if it got here" view can be linked. */

/** Reads the what-if price from a query string, or null when there is none or it isn't a positive number. */
export function readAt(search: string): number | null {
  const raw = new URLSearchParams(search).get('at');
  if (raw === null || raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 && n < 1e12 ? n : null;
}

/** The query string with `at` set to four significant digits, or removed for null. */
export function withAt(search: string, at: number | null): string {
  const q = new URLSearchParams(search);
  if (at !== null && at > 0) q.set('at', String(Number(at.toPrecision(4))));
  else q.delete('at');
  return q.size ? `?${q}` : '';
}

/** Rewrites the address bar without a history entry: dragging a price isn't a navigation. */
export function replaceAt(at: number | null) {
  const next = `${window.location.pathname}${withAt(window.location.search, at)}`;
  if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, '', next);
}
