/**
 * Loads a wallet's portfolio: its holdings from RPC, their prices from CoinGecko, then a quick
 * read of each of the top few with the wallet placed on it, one token at a time so a big wallet
 * can't spend the CoinGecko budget in one go. Rows show up as each token is read.
 */
import { useEffect, useState } from 'react';
import { loadAnalysis } from '../analysis/load.ts';
import { loadPosition } from '../analysis/position.ts';
import { QUICK } from '../board/load.ts';
import { cg } from '../cg/client.ts';
import { rpc } from '../solana/rpc.ts';
import { errorMessage } from '../ui/useAnalysis.ts';
import { fetchTokens } from '../watch/prices.ts';
import { fetchHoldings, splitPortfolio, valueHoldings, type PortfolioSplit } from './holdings.ts';
import { portfolioRow, type PortfolioRow } from './row.ts';

export type RowState = { status: 'pending' } | { status: 'ready'; row: PortfolioRow } | { status: 'error'; message: string };

export type PortfolioState =
  | { status: 'idle' }
  | { status: 'listing' }
  | { status: 'error'; message: string }
  | { status: 'reading' | 'done'; split: PortfolioSplit; rows: ReadonlyMap<string, RowState>; readAt: number | null };

/** Holdings priced at most: a wallet with hundreds of dust tokens shouldn't cost more than a few calls. */
export const MAX_PRICED = 90;

export function usePortfolio(wallet: string | null, top: number, attempt = 0): PortfolioState {
  const [state, setState] = useState<PortfolioState>({ status: 'idle' });

  useEffect(() => {
    if (!wallet) {
      setState({ status: 'idle' });
      return;
    }
    let live = true;
    setState({ status: 'listing' });
    (async () => {
      const holdings = (await fetchHoldings(rpc, wallet)).sort((a, b) => b.amount - a.amount).slice(0, MAX_PRICED);
      const tokens = await fetchTokens(
        cg,
        holdings.map((h) => h.mint),
      );
      const split = splitPortfolio(valueHoldings(holdings, tokens), top);
      const rows = new Map<string, RowState>(split.top.map((h) => [h.mint, { status: 'pending' }]));
      if (!live) return;
      setState({ status: 'reading', split, rows: new Map(rows), readAt: null });
      for (const h of split.top) {
        if (!live) return;
        try {
          const a = await loadAnalysis(cg, h.mint, { maxPages: QUICK.maxPages, candles: QUICK.candles });
          const p = await loadPosition(rpc, cg, a, wallet, { maxTransactions: 20 });
          rows.set(h.mint, { status: 'ready', row: portfolioRow(a, p) });
        } catch (err) {
          rows.set(h.mint, { status: 'error', message: errorMessage(err) });
        }
        if (live) setState({ status: 'reading', split, rows: new Map(rows), readAt: null });
      }
      if (live) setState({ status: 'done', split, rows: new Map(rows), readAt: Date.now() });
    })().catch((err: unknown) => live && setState({ status: 'error', message: errorMessage(err).replace('analyse this token', 'read this wallet') }));
    return () => {
      live = false;
    };
  }, [wallet, top, attempt]);

  return state;
}
