/**
 * A wallet's portfolio: every token it holds, across both token programs, valued at CoinGecko's
 * price and cut to the top few by value, so the "where you stand" reads that follow stay
 * within a sensible CoinGecko budget.
 */
import type { TokenMarket } from '../cg/types.ts';
import { parseTokenAccounts } from '../solana/parse.ts';
import type { RpcClient } from '../solana/rpc.ts';

export const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE9mEVN6sVqWhB'] as const;

/** Tokens read in full by default: each full read is about 29 CoinGecko calls. */
export const DEFAULT_TOP = 5;
/** Positions worth less than this are left out as dust. */
export const MIN_VALUE_USD = 1;

export interface Holding {
  mint: string;
  amount: number;
  accounts: number;
}

export interface ValuedHolding extends Holding {
  token: TokenMarket | null;
  valueUsd: number | null;
}

/** Adds up a wallet's token accounts by mint, leaving out empty ones. */
export function sumHoldings(results: readonly unknown[]): Holding[] {
  const by = new Map<string, Holding>();
  for (const r of results) {
    for (const a of parseTokenAccounts(r)) {
      if (!(a.amount > 0)) continue;
      const h = by.get(a.mint) ?? { mint: a.mint, amount: 0, accounts: 0 };
      h.amount += a.amount;
      h.accounts += 1;
      by.set(a.mint, h);
    }
  }
  return [...by.values()];
}

export async function fetchHoldings(rpc: RpcClient, owner: string): Promise<Holding[]> {
  const results = await Promise.all(TOKEN_PROGRAMS.map((programId) => rpc.call('getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed' }])));
  return sumHoldings(results);
}

/** Values each holding at its price, biggest first; tokens CoinGecko doesn't price go last. */
export function valueHoldings(holdings: readonly Holding[], tokens: ReadonlyMap<string, TokenMarket>): ValuedHolding[] {
  return holdings
    .map((h) => {
      const token = tokens.get(h.mint) ?? null;
      const valueUsd = token?.priceUsd != null ? h.amount * token.priceUsd : null;
      return { ...h, token, valueUsd };
    })
    .sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));
}

export interface PortfolioSplit {
  /** Read in full: the top `n` by value, above the dust line. */
  top: ValuedHolding[];
  /** Priced but outside the top, or under the dust line. */
  rest: ValuedHolding[];
  /** Tokens CoinGecko has no price for. */
  unpriced: ValuedHolding[];
  totalUsd: number;
}

export function splitPortfolio(valued: readonly ValuedHolding[], n = DEFAULT_TOP, minUsd = MIN_VALUE_USD): PortfolioSplit {
  const priced = valued.filter((v) => v.valueUsd !== null);
  const worth = priced.filter((v) => v.valueUsd! >= minUsd);
  return {
    top: worth.slice(0, n),
    rest: [...worth.slice(n), ...priced.filter((v) => v.valueUsd! < minUsd)],
    unpriced: valued.filter((v) => v.valueUsd === null),
    totalUsd: priced.reduce((s, v) => s + v.valueUsd!, 0),
  };
}
