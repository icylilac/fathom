/**
 * The wallet in the top bar: an identicon and the short address once one is picked, or a button
 * that opens the picker. Any page can open it with openWalletPicker().
 */
import { useEffect, useRef, useState } from 'react';
import { shortAddress } from '../solana/address.ts';
import { useChosenWallet } from '../wallet/chosen.ts';
import { disconnectWallet } from '../wallet/standard.ts';
import { Identicon } from './Identicon.tsx';
import { WalletBar } from './WalletBar.tsx';
import { OPEN_EVENT } from './walletPicker.ts';

export function WalletChip() {
  const [chosen, setChosen] = useChosenWallet();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function clear() {
    if (chosen?.via) await disconnectWallet(chosen.via).catch(() => {});
    setChosen(null);
    setOpen(false);
  }

  return (
    <div className="wallet-menu" ref={box}>
      {chosen ? (
        <button type="button" className="wallet-chip" title={chosen.address} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <Identicon address={chosen.address} />
          <span className="num">{shortAddress(chosen.address)}</span>
          {chosen.via && <img src={chosen.via.icon} alt={chosen.via.name} width={14} height={14} />}
        </button>
      ) : (
        <button type="button" className="wallet-chip connect-chip" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          Connect wallet
        </button>
      )}
      {open && (
        <div className="wallet-pop" role="dialog" aria-label="Wallet">
          {chosen ? (
            <>
              <p className="muted">
                {chosen.via ? `Connected with ${chosen.via.name}.` : 'Looking at this address read-only.'} Fathom only reads the public address.
              </p>
              <p className="num wallet-full">{chosen.address}</p>
              <button type="button" className="small" onClick={() => void clear()}>
                {chosen.via ? 'Disconnect' : 'Change wallet'}
              </button>
            </>
          ) : (
            <>
              <p className="muted">Connect a wallet, or paste any address to look at it read-only.</p>
              <WalletBar
                onPick={(next) => {
                  setChosen(next);
                  setOpen(false);
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
