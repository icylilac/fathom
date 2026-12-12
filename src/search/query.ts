/**
 * What the search box should do with what's typed: open a pasted address straight away, look up
 * a name or symbol on CoinGecko, or wait for more letters. Pure, so the rules are tested alone.
 */
import type { CgClient } from '../cg/client.ts';
import { MINT_RE } from '../cg/coverage.ts';
import { parseSearch, type SearchHit } from './parse.ts';

/** Fewer letters than this match too many tokens to be worth a call. */
export const MIN_QUERY = 2;
/** Hits shown in the list. */
export const MAX_HITS = 8;

export type Intent = { kind: 'empty' } | { kind: 'address'; mint: string } | { kind: 'short' } | { kind: 'name'; query: string };

export function classify(raw: string): Intent {
  // Addresses are often pasted with a trailing space, or copied out of a Solscan URL.
  const text = raw.trim();
  if (text === '') return { kind: 'empty' };
  const fromUrl = text.match(/(?:token|address|account|coins\/solana)\/([1-9A-HJ-NP-Za-km-z]{32,44})(?:[/?#]|$)/);
  if (fromUrl) return { kind: 'address', mint: fromUrl[1]! };
  if (MINT_RE.test(text)) return { kind: 'address', mint: text };
  if (text.replace(/^\$/, '').length < MIN_QUERY) return { kind: 'short' };
  // "$BONK" is how people write tickers.
  return { kind: 'name', query: text.replace(/^\$/, '').slice(0, 60) };
}

export async function searchTokens(client: CgClient, query: string): Promise<SearchHit[]> {
  const json = await client.get('onchain/search/pools', { query, network: 'solana', include: 'base_token,quote_token' });
  return parseSearch(json, query).slice(0, MAX_HITS);
}
