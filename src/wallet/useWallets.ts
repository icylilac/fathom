/** The Solana wallets installed in this browser, kept up to date as extensions load. */
import { useEffect, useState } from 'react';
import { watchWallets, type StandardWallet } from './standard.ts';

export function useWallets(): StandardWallet[] {
  const [wallets, setWallets] = useState<StandardWallet[]>([]);
  useEffect(() => watchWallets(window, setWallets), []);
  return wallets;
}
