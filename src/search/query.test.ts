import { describe, expect, it } from 'vitest';
import fixture from './__fixtures__/search_pools.json';
import type { CgClient } from '../cg/client.ts';
import { classify, MAX_HITS, searchTokens } from './query.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('classify', () => {
  it('opens a pasted address, trimmed', () => {
    expect(classify(`  ${BONK} `)).toEqual({ kind: 'address', mint: BONK });
  });

  it('pulls the address out of a Solscan, Birdeye or CoinGecko link', () => {
    expect(classify(`https://solscan.io/token/${BONK}`)).toEqual({ kind: 'address', mint: BONK });
    expect(classify(`https://birdeye.so/token/${BONK}?chain=solana`)).toEqual({ kind: 'address', mint: BONK });
    expect(classify(`https://www.coingecko.com/en/coins/solana/${BONK}`)).toEqual({ kind: 'address', mint: BONK });
  });

  it('looks up names and tickers, without the $', () => {
    expect(classify('bonk')).toEqual({ kind: 'name', query: 'bonk' });
    expect(classify('$WIF')).toEqual({ kind: 'name', query: 'WIF' });
  });

  it('waits for a second letter and ignores blanks', () => {
    expect(classify('b')).toEqual({ kind: 'short' });
    expect(classify('$b')).toEqual({ kind: 'short' });
    expect(classify('   ')).toEqual({ kind: 'empty' });
  });
});

describe('searchTokens', () => {
  it('asks for Solana pools with both tokens included, and caps the hits', async () => {
    const asked: { path: string; query?: Record<string, unknown> }[] = [];
    const client = {
      calls: 0,
      async get(path: string, query?: Record<string, unknown>) {
        asked.push({ path, query });
        return fixture;
      },
    } as unknown as CgClient;
    const hits = await searchTokens(client, 'bonk');
    expect(asked).toEqual([{ path: 'onchain/search/pools', query: { query: 'bonk', network: 'solana', include: 'base_token,quote_token' } }]);
    expect(hits[0]!.mint).toBe(BONK);
    expect(hits.length).toBeLessThanOrEqual(MAX_HITS);
  });
});
