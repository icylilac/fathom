/**
 * Cost-basis shapes. Every number carries where it came from, because the sources differ a
 * lot in quality: CoinGecko's holder and trader averages cover a wallet's whole history, the
 * trade tape only covers the window we paged through.
 */

/** Where a number came from: top holders, top traders, or our own replay of the trade tape. */
export type Source = 'holder' | 'trader' | 'tape';

/** A wallet's position as rebuilt from the tape alone. */
export interface TapePosition {
  wallet: string;
  /** Tokens bought in the window and still held (never negative). */
  amount: number;
  /** Average cost of `amount`, or null when the wallet holds nothing we saw it buy. */
  avgBuyUsd: number | null;
  /** Totals seen in the window, before netting. */
  bought: number;
  boughtUsd: number;
  sold: number;
  /** Tokens sold beyond what we saw bought: inventory from before the window or from transfers. */
  unseenSold: number;
  /** Profit or loss on sells against the average cost at the time, for the part of each sell we saw bought. */
  realizedUsd: number;
  trades: number;
}

/** A wallet's current position after merging every source. */
export interface Position {
  wallet: string;
  /** Tokens held now, as best we know. */
  amount: number;
  amountSource: Source;
  /** Average buy price in USD, or null when no source knows it. */
  avgBuyUsd: number | null;
  basisSource: Source | null;
  /** CoinGecko's label for known wallets (pools, exchanges), if any. */
  label: string | null;
}
