import { describe, expect, it } from 'vitest';
import fixture from './__fixtures__/search_pools.json';
import { activity, parseSearch } from './parse.ts';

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

  it('puts an exact symbol match first, then the most traded', () => {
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

  it('matches a symbol listed with a $ whether or not the query has one', () => {
    const pool = (mint: string, symbol: string, reserve: string) => ({
      data: {
        attributes: { name: `${symbol} / SOL`, reserve_in_usd: reserve },
        relationships: { base_token: { data: { id: `solana_${mint}` } }, quote_token: { data: { id: 'solana_So11111111111111111111111111111111111111112' } } },
      },
      included: { id: `solana_${mint}`, attributes: { symbol, name: symbol } },
    });
    const a = pool('Wif1111111111111111111111111111111111111111', '$WIF', '10');
    const b = pool('Wif2222222222222222222222222222222222222222', 'WIFE', '99');
    const json = { data: [a.data, b.data], included: [a.included, b.included] };
    expect(parseSearch(json, 'wif')[0]!.symbol).toBe('$WIF');
    expect(parseSearch(json, '$wif')[0]!.symbol).toBe('$WIF');
  });

  it('ranks a copy with deep but untraded liquidity below the real token', () => {
    // Shapes from a live "bonk" search: a copy seeded one $1.7M pool that traded $1 in a day.
    expect(activity({ liquidityUsd: 1_726_742, volume24hUsd: 1 })).toBeLessThan(activity({ liquidityUsd: 697_864, volume24hUsd: 238_572 }));
    expect(activity({ liquidityUsd: 0, volume24hUsd: 1e9 })).toBe(0);
  });
});
