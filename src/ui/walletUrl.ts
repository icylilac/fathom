/** `&wallet=<address>` in the URL, so a "where you stand" view can be linked and reloaded. */
import { isAddress } from '../solana/address.ts';

/** The wallet in a query string, or null when there is none or it isn't a valid address. */
export function readWallet(search: string): string | null {
  const w = new URLSearchParams(search).get('wallet')?.trim();
  return w && isAddress(w) ? w : null;
}

/** The query string with `wallet` set or removed, keeping every other parameter in place. */
export function withWallet(search: string, wallet: string | null): string {
  const q = new URLSearchParams(search);
  if (wallet) q.set('wallet', wallet);
  else q.delete('wallet');
  return q.size ? `?${q}` : '';
}

/** Rewrites the address bar without adding a history entry: picking a wallet isn't a navigation. */
export function replaceWallet(wallet: string | null) {
  const next = `${window.location.pathname}${withWallet(window.location.search, wallet)}`;
  if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, '', next);
}
