/**
 * Live prices for a list of tokens, 30 to a call through `tokens/multi`: the watchlist, the ticker
 * tape, alerts and the portfolio all price their tokens this way.
 */
import type { CgClient } from '../cg/client.ts';
import { parseTokens } from '../cg/parse.ts';
import type { TokenMarket } from '../cg/types.ts';

export const MULTI_MAX = 30;

export function chunks<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** The tokens CoinGecko knows among `mints`, by mint. Unknown mints are left out. */
export async function fetchTokens(client: CgClient, mints: readonly string[]): Promise<Map<string, TokenMarket>> {
  const unique = [...new Set(mints)];
  const out = new Map<string, TokenMarket>();
  for (const part of chunks(unique, MULTI_MAX)) {
    const json = await client.get(`onchain/networks/solana/tokens/multi/${part.join(',')}`);
    for (const t of parseTokens(json)) out.set(t.address, t);
  }
  return out;
}

/** Price now over a reference price, minus 1; null when either is missing. */
export function changeSince(nowUsd: number | null | undefined, thenUsd: number | null | undefined): number | null {
  return nowUsd != null && thenUsd != null && thenUsd > 0 && nowUsd > 0 ? nowUsd / thenUsd - 1 : null;
}
