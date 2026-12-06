/**
 * Loads the pools that trade a token: one CoinGecko call for the 20 busiest, with dex names and
 * both tokens included so every pool can be read from the token's side.
 */
import type { CgClient } from '../cg/client.ts';
import { parsePools } from '../cg/parse.ts';
import type { Pool } from '../cg/types.ts';

export async function loadPools(client: CgClient, mint: string): Promise<Pool[]> {
  const json = await client.get(`onchain/networks/solana/tokens/${mint}/pools`, {
    include: 'dex,base_token,quote_token',
    sort: 'h24_volume_usd_liquidity_desc',
    page: 1,
  });
  return parsePools(json, mint);
}
