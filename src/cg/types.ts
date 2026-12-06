/** The shapes Fathom works with, parsed out of CoinGecko's JSON:API responses. */

export interface TokenMarket {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  image: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  /** Supply in whole tokens (already divided by decimals). */
  totalSupply: number | null;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
}

export interface TokenInfo {
  holdersCount: number | null;
  /** Share of supply held by the top 10, 11–20, 21–40 and the rest, in percent. */
  distribution: { top10: number | null; next10: number | null; next20: number | null; rest: number | null };
  gtScore: number | null;
  categories: string[];
}

export interface Holder {
  rank: number;
  address: string;
  label: string | null;
  amount: number;
  /** Percent of supply. */
  pct: number;
  valueUsd: number | null;
  /** Null when CoinGecko has no buy history for this wallet (often pools, CEXes, or pre-index holders). */
  avgBuyUsd: number | null;
  unrealizedPnlUsd: number | null;
  realizedPnlUsd: number | null;
}

export interface Trader {
  address: string;
  avgBuyUsd: number | null;
  avgSellUsd: number | null;
  balance: number | null;
  boughtAmount: number;
  soldAmount: number;
  boughtUsd: number;
  soldUsd: number;
  realizedPnlUsd: number | null;
  unrealizedPnlUsd: number | null;
}

export interface Trade {
  timestamp: number;
  txHash: string;
  wallet: string;
  /** From the token's point of view: the wallet acquired it (buy) or gave it up (sell). */
  side: 'buy' | 'sell';
  amount: number;
  priceUsd: number;
  valueUsd: number;
  pool: string;
  dex: string;
  /** CoinGecko flags trades with implausible prices (thin pools, bad routes). The cost-basis engine skips them. */
  anomalous: boolean;
  /**
   * Set on a wallet's own history (never by CoinGecko) when tokens moved without a swap. A transfer out
   * reduces the position at average cost but realizes no profit or loss.
   */
  transfer?: boolean;
}

export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface HolderPoint {
  t: number;
  holders: number;
}

/** One pool that trades the token, seen from the token's side. */
export interface Pool {
  address: string;
  /** CoinGecko's pool name, like "Bonk / SOL 0.25%". */
  name: string;
  /** CoinGecko's dex id, like "raydium-clmm". */
  dex: string;
  /** Human name for the dex, like "Raydium (CLMM)"; the id when CoinGecko sends none. */
  dexName: string;
  /** Whether the token is the pool's base or quote token. CoinGecko lists pools from both sides. */
  side: 'base' | 'quote';
  /** The token's USD price in this pool. */
  priceUsd: number | null;
  /** The token on the other side of the pool. */
  pair: { address: string; symbol: string; priceUsd: number | null };
  /** Both sides of the pool, in USD. */
  reserveUsd: number | null;
  volume24hUsd: number | null;
  /** Buys plus sells in the last 24 hours. */
  trades24h: number | null;
  /** Pool creation time in ms. */
  createdAt: number | null;
}
