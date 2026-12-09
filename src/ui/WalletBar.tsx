/**
 * Getting a wallet into the token view: connect one through the Wallet Standard, or paste any
 * address to look at it read-only. Either way Fathom only reads the public address.
 */
import { useState, type FormEvent } from 'react';
import { isAddress, shortAddress } from '../solana/address.ts';
import { connectWallet, disconnectWallet, type StandardWallet } from '../wallet/standard.ts';
import { useWallets } from '../wallet/useWallets.ts';

export interface ChosenWallet {
  address: string;
  /** The wallet it was connected through, or null for a pasted or linked address. */
  via: StandardWallet | null;
}

export interface WalletBarProps {
  chosen: ChosenWallet | null;
  onChange: (next: ChosenWallet | null) => void;
}

export function WalletBar({ chosen, onChange }: WalletBarProps) {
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
      else onChange({ address, via: w });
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
    onChange({ address, via: null });
  }

  async function clear() {
    if (chosen?.via) await disconnectWallet(chosen.via).catch(() => {});
    onChange(null);
  }

  if (chosen) {
    return (
      <div className="wallet-bar">
        <span className="wallet-chip" title={chosen.address}>
          {chosen.via && <img src={chosen.via.icon} alt="" width={18} height={18} />}
          <span className="num">{shortAddress(chosen.address)}</span>
          <span className="muted">{chosen.via ? `connected with ${chosen.via.name}` : 'read-only'}</span>
        </span>
        <button type="button" className="small" onClick={() => void clear()}>
          {chosen.via ? 'Disconnect' : 'Change wallet'}
        </button>
      </div>
    );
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
