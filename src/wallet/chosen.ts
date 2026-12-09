/**
 * The wallet the visitor picked, shared by every page: the top bar shows it, the token view
 * places it on the map. A connected wallet stays connected for the tab; after a reload the
 * address comes back read-only, from the link or from this tab's session.
 */
import { useSyncExternalStore } from 'react';
import { isAddress } from '../solana/address.ts';
import type { StandardWallet } from './standard.ts';

export interface ChosenWallet {
  address: string;
  /** The wallet it was connected through, or null for a pasted or linked address. */
  via: StandardWallet | null;
}

export const SESSION_KEY = 'fathom.wallet';

export interface WalletStore {
  get: () => ChosenWallet | null;
  set: (next: ChosenWallet | null) => void;
  subscribe: (listener: () => void) => () => void;
}

/** A store over any session storage, so it's tested without a browser. */
export function createWalletStore(initial: ChosenWallet | null, session: Pick<Storage, 'setItem' | 'removeItem'> | null): WalletStore {
  let chosen = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => chosen,
    set(next) {
      if (next && !isAddress(next.address)) return;
      chosen = next;
      try {
        if (next) session?.setItem(SESSION_KEY, next.address);
        else session?.removeItem(SESSION_KEY);
      } catch {
        // Private windows can refuse storage; the wallet still works for this page.
      }
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The wallet to start with: the link's `wallet=` first, then the one picked earlier in this tab. */
export function initialWallet(linked: string | null, session: Pick<Storage, 'getItem'> | null): ChosenWallet | null {
  if (linked) return { address: linked, via: null };
  let saved: string | null = null;
  try {
    saved = session?.getItem(SESSION_KEY) ?? null;
  } catch {
    saved = null;
  }
  return saved && isAddress(saved) ? { address: saved, via: null } : null;
}

let store: WalletStore | null = null;

/** The page's one store, made on first use from the address bar and session storage. */
export function walletStore(): WalletStore {
  if (!store) {
    const session = typeof sessionStorage === 'undefined' ? null : sessionStorage;
    const linked = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('wallet');
    store = createWalletStore(initialWallet(linked && isAddress(linked) ? linked : null, session), session);
  }
  return store;
}

export function useChosenWallet(): [ChosenWallet | null, (next: ChosenWallet | null) => void] {
  const s = walletStore();
  const chosen = useSyncExternalStore(s.subscribe, s.get, s.get);
  return [chosen, s.set];
}
