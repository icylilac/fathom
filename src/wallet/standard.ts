/**
 * Finds Solana wallets through the Wallet Standard, the protocol Phantom, Solflare, Backpack and
 * most other Solana wallets use to announce themselves to a page. This is the same handshake
 * `@wallet-standard/app` performs, in a few lines instead of a dependency:
 *
 *   - the page dispatches `wallet-standard:app-ready` with a `register` function, for wallets
 *     that loaded first and are waiting;
 *   - wallets that load later dispatch `wallet-standard:register-wallet` with a callback, which
 *     the page calls with the same `register` function.
 *
 * Fathom only ever uses `standard:connect` to read the wallet's public address. It never asks
 * for a signature or a transaction.
 */

export interface WalletAccount {
  readonly address: string;
}

export interface StandardWallet {
  readonly name: string;
  /** A data: URI for the wallet's icon. */
  readonly icon: string;
  readonly chains: readonly string[];
  readonly features: Readonly<Record<string, unknown>>;
  readonly accounts: readonly WalletAccount[];
}

interface ConnectFeature {
  connect(input?: { silent?: boolean }): Promise<{ accounts: readonly WalletAccount[] }>;
}
interface DisconnectFeature {
  disconnect(): Promise<void>;
}

interface RegisterApi {
  register(...wallets: StandardWallet[]): () => void;
}

const APP_READY = 'wallet-standard:app-ready';
const REGISTER = 'wallet-standard:register-wallet';

/** A wallet Fathom can use: it supports Solana and can connect. */
export function isSolanaWallet(w: unknown): w is StandardWallet {
  const x = w as Partial<StandardWallet> | null;
  if (!x || typeof x.name !== 'string' || !Array.isArray(x.chains) || typeof x.features !== 'object' || x.features === null) return false;
  const connect = (x.features as Record<string, unknown>)['standard:connect'] as Partial<ConnectFeature> | undefined;
  return x.chains.some((c) => typeof c === 'string' && c.startsWith('solana:')) && typeof connect?.connect === 'function';
}

/**
 * Collects wallets as they register on `target` (the window) and reports the list, deduplicated
 * by name, each time it changes. Returns a function that stops listening.
 */
export function watchWallets(target: EventTarget, onChange: (wallets: StandardWallet[]) => void): () => void {
  const byName = new Map<string, StandardWallet>();
  const api: RegisterApi = {
    register(...wallets) {
      let changed = false;
      for (const w of wallets) {
        if (!isSolanaWallet(w) || byName.has(w.name)) continue;
        byName.set(w.name, w);
        changed = true;
      }
      if (changed) onChange([...byName.values()]);
      return () => {
        for (const w of wallets) if (byName.get(w.name) === w) byName.delete(w.name);
        onChange([...byName.values()]);
      };
    },
  };
  const onRegister = (e: Event) => {
    const callback = (e as CustomEvent<unknown>).detail;
    if (typeof callback === 'function') {
      try {
        callback(api);
      } catch {
        // A broken wallet extension shouldn't take the page down.
      }
    }
  };
  target.addEventListener(REGISTER, onRegister);
  target.dispatchEvent(new CustomEvent(APP_READY, { detail: api }));
  return () => target.removeEventListener(REGISTER, onRegister);
}

/** Asks the wallet to connect and returns the first Solana address it shares, or null if it shares none. */
export async function connectWallet(w: StandardWallet): Promise<string | null> {
  const { accounts } = await (w.features['standard:connect'] as ConnectFeature).connect();
  const list = accounts.length ? accounts : w.accounts;
  return list[0]?.address ?? null;
}

/** Disconnects if the wallet supports it; some wallets don't, and that's fine. */
export async function disconnectWallet(w: StandardWallet): Promise<void> {
  const d = w.features['standard:disconnect'] as Partial<DisconnectFeature> | undefined;
  if (typeof d?.disconnect === 'function') await d.disconnect();
}
