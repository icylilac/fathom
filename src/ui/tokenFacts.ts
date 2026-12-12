/**
 * The strip of facts under a token's name, and the outside links next to it. Pure, so which facts
 * show and how they read is tested alone.
 */
import type { TokenMarket } from '../cg/types.ts';
import { usdShort } from './format.ts';

export interface Fact {
  label: string;
  value: string;
  /** A one-line explanation, shown on hover. */
  title?: string;
}

/** Market cap when CoinGecko knows it, else FDV (labelled as such); then liquidity and volume. Unknowns are left out. */
export function tokenFacts(t: Pick<TokenMarket, 'marketCapUsd' | 'fdvUsd' | 'liquidityUsd' | 'volume24hUsd'>): Fact[] {
  const out: Fact[] = [];
  if (t.marketCapUsd !== null && t.marketCapUsd > 0) out.push({ label: 'Market cap', value: usdShort(t.marketCapUsd) });
  else if (t.fdvUsd !== null && t.fdvUsd > 0)
    out.push({
      label: 'FDV',
      value: usdShort(t.fdvUsd),
      title: 'Fully diluted value: price times total supply. CoinGecko has no circulating supply for this token.',
    });
  if (t.liquidityUsd !== null && t.liquidityUsd > 0)
    out.push({ label: 'Liquidity', value: usdShort(t.liquidityUsd), title: 'Reserves across the pools CoinGecko tracks for this token.' });
  if (t.volume24hUsd !== null && t.volume24hUsd > 0) out.push({ label: 'Volume 24h', value: usdShort(t.volume24hUsd) });
  return out;
}

/** Where else to look at the token: an explorer, and CoinGecko's onchain pages on GeckoTerminal. */
export function outsideLinks(mint: string): { label: string; href: string }[] {
  return [
    { label: 'Solscan', href: `https://solscan.io/token/${mint}` },
    { label: 'GeckoTerminal', href: `https://www.geckoterminal.com/solana/tokens/${mint}` },
  ];
}
