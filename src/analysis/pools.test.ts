import { describe, expect, it } from 'vitest';
import pools from '../cg/__fixtures__/pools.json';
import type { CgClient, Query } from '../cg/client.ts';
import { loadPools } from './pools.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('loadPools', () => {
  it('asks for the busiest pools with dex and token names, in one call', async () => {
    const seen: Array<{ path: string; query?: Query }> = [];
    const client: CgClient = {
      calls: 0,
      async get<T>(path: string, query?: Query) {
        seen.push({ path, query });
        return pools as T;
      },
    };
    const list = await loadPools(client, BONK);
    expect(seen).toEqual([
      {
        path: `onchain/networks/solana/tokens/${BONK}/pools`,
        query: { include: 'dex,base_token,quote_token', sort: 'h24_volume_usd_liquidity_desc', page: 1 },
      },
    ]);
    expect(list).toHaveLength(20);
  });
});
