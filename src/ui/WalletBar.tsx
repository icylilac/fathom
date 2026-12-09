/**
 * Getting a wallet in: connect one through the Wallet Standard, or paste any address to look at
 * it read-only. Either way Fathom only reads the public address. Lives in the top bar's wallet
 * menu; the pick goes to the shared wallet store.
 */
import { useState, type FormEvent } from 'react';
import { isAddress } from '../solana/address.ts';
import type { ChosenWallet } from '../wallet/chosen.ts';
import { connectWallet, type StandardWallet } from '../wallet/standard.ts';
import { useWallets } from '../wallet/useWallets.ts';

export type { ChosenWallet } from '../wallet/chosen.ts';

export function WalletBar({ onPick }: { onPick: (next: ChosenWallet) => void }) {
  const wallets = useWallets();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function connect(w: StandardWallet) {
    setBusy(w.name);
    setError(null);
    try {
      const address = await connectWallet(w);
      if (!address || !isAddress(address)) setError(`${w.name} did not share a Solana address.`);
      else onPick({ address, via: w });
    } catch {
      setError(`${w.name} did not connect. You can paste an address instead.`);
    } finally {
      setBusy(null);
    }
  }

  function paste(e: FormEvent) {
    e.preventDefault();
    const address = draft.trim();
    if (!isAddress(address)) {
      setError('That does not look like a Solana wallet address.');
      return;
    }
    setError(null);
    setDraft('');
    onPick({ address, via: null });
  }

  return (
    <div className="wallet-bar">
      {wallets.map((w) => (
        <button key={w.name} type="button" className="small connect" disabled={busy !== null} onClick={() => void connect(w)}>
          <img src={w.icon} alt="" width={18} height={18} />
          {busy === w.name ? 'Connecting…' : `Connect ${w.name}`}
        </button>
      ))}
      {wallets.length === 0 && <span className="muted">No Solana wallet found in this browser.</span>}
      <form className="paste" onSubmit={paste}>
        <label htmlFor="wallet-address" className="sr-only">
          Wallet address
        </label>
        <input
          id="wallet-address"
          className="num"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={wallets.length ? 'or paste any wallet address' : 'Paste any wallet address'}
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="small">
          Look up
        </button>
      </form>
      {error && (
        <span className="wallet-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
