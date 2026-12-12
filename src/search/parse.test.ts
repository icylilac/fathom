import { describe, expect, it } from 'vitest';
import fixture from './__fixtures__/search_pools.json';
import { parseSearch } from './parse.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('parseSearch', () => {
  it('folds every pool of a token into one hit, with the liquidity summed', () => {
    const hits = parseSearch(fixture, 'bonk');
    const bonk = hits.filter((h) => h.mint === BONK);
    expect(bonk).toHaveLength(1);
    expect(bonk[0]!.pools).toBe(7);
    expect(bonk[0]!.liquidityUsd).toBeCloseTo(611568.77, 0);
    expect(bonk[0]!.name).toBe('Bonk');
    expect(bonk[0]!.image).toMatch(/^https:\/\//);
  });

  it('takes price and change from the deepest pool', () => {
    const bonk = parseSearch(fixture).find((h) => h.mint === BONK)!;
    // The Bonk / USDC pool holds $194k, more than any SOL pool.
    const usdc = (fixture.data as { attributes: { reserve_in_usd: string; base_token_price_usd: string } }[]).find(
      (p) => p.attributes.reserve_in_usd === '194440.9837',
    )!;
    expect(bonk.priceUsd).toBeCloseTo(Number(usdc.attributes.base_token_price_usd), 12);
  });

  it('puts an exact symbol match first, then the deepest', () => {
    expect(parseSearch(fixture, 'saviour')[0]!.symbol.toLowerCase()).toBe('saviour');
    expect(parseSearch(fixture, 'bonk')[0]!.mint).toBe(BONK);
    expect(parseSearch(fixture, 'zzz')[0]!.mint).toBe(BONK);
  });

  it('reads the quote side of a pool when the base is SOL or a stablecoin', () => {
    const json = {
      data: [
        {
          attributes: {
            name: 'SOL / FOO',
            quote_token_price_usd: '2',
            base_token_price_usd: '150',
            reserve_in_usd: '10',
            price_change_percentage: { h24: '5' },
          },
          relationships: {
            base_token: { data: { id: 'solana_So11111111111111111111111111111111111111112' } },
            quote_token: { data: { id: 'solana_Foo1111111111111111111111111111111111111' } },
          },
        },
      ],
    };
    const [hit] = parseSearch(json);
    expect(hit).toMatchObject({ mint: 'Foo1111111111111111111111111111111111111', symbol: 'FOO', priceUsd: 2, change24h: null });
  });

  it('skips pools of two quote tokens and survives an empty body', () => {
    const json = {
      data: [
        {
          attributes: { name: 'SOL / USDC', reserve_in_usd: '1' },
          relationships: {
            base_token: { data: { id: 'solana_So11111111111111111111111111111111111111112' } },
            quote_token: { data: { id: 'solana_EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' } },
          },
        },
      ],
    };
    expect(parseSearch(json)).toEqual([]);
    expect(parseSearch({})).toEqual([]);
    expect(parseSearch(null)).toEqual([]);
  });
});
