/**
 * Finds what the token's data already says about one wallet, best source first: CoinGecko's
 * top holders, then top traders (both cover the wallet's whole history), then our replay of the
 * trade tape (which only covers the window we read).
 */
import type { Holder, Trade, Trader } from '../cg/types.ts';
import { replayTape } from './ledger.ts';
import type { Source, TapePosition } from './types.ts';

export interface Listed {
  /** Where the basis came from, or null when the wallet is listed but unpriced. */
  source: Source | null;
  avgBuyUsd: number | null;
  /** Balance the source reports, if it does. */
  amount: number | null;
  realizedUsd: number | null;
  /** Rank among top holders, 1-based, if listed. */
  holderRank: number | null;
  isTrader: boolean;
  /** The wallet's own replay of the tape, if it traded in the window. */
  tape: TapePosition | null;
}

export interface LookupInput {
  holders?: readonly Holder[] | null;
  traders?: readonly Trader[] | null;
  trades?: readonly Trade[];
}

export function lookupWallet(wallet: string, { holders, traders, trades = [] }: LookupInput): Listed {
  const h = holders?.find((x) => x.address === wallet) ?? null;
  const t = traders?.find((x) => x.address === wallet) ?? null;
  const mine = trades.filter((x) => x.wallet === wallet);
  const tape = mine.length ? (replayTape(mine).get(wallet) ?? null) : null;

  const base = {
    holderRank: h?.rank ?? null,
    isTrader: t !== null,
    tape,
    realizedUsd: t?.realizedPnlUsd ?? h?.realizedPnlUsd ?? null,
  };
  if (h && h.avgBuyUsd !== null) return { ...base, source: 'holder', avgBuyUsd: h.avgBuyUsd, amount: h.amount };
  if (t && t.avgBuyUsd !== null) return { ...base, source: 'trader', avgBuyUsd: t.avgBuyUsd, amount: t.balance ?? h?.amount ?? null };
  if (tape && tape.amount > 0 && tape.avgBuyUsd !== null) {
    return { ...base, source: 'tape', avgBuyUsd: tape.avgBuyUsd, amount: h?.amount ?? tape.amount, realizedUsd: base.realizedUsd ?? tape.realizedUsd };
  }
  return { ...base, source: null, avgBuyUsd: null, amount: h?.amount ?? t?.balance ?? null };
}
