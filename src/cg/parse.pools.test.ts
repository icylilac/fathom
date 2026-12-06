import { describe, expect, it } from 'vitest';
import pools from './__fixtures__/pools.json';
import { parsePools } from './parse.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('parsePools', () => {
  const list = parsePools(pools, BONK);

  it('reads every pool that trades the token', () => {
    expect(list).toHaveLength(20);
    expect(list[0]).toMatchObject({
      address: '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9',
      name: 'Bonk / SOL',
      dex: 'orca',
      dexName: 'Orca',
      side: 'base',
      pair: { symbol: 'SOL', address: 'So11111111111111111111111111111111111111112' },
    });
    expect(list[0]!.priceUsd).toBeCloseTo(0.000001770919596, 15);
    expect(list[0]!.reserveUsd).toBeCloseTo(176699.86, 2);
    expect(list[0]!.trades24h).toBe(7351 + 7500);
    expect(list[0]!.createdAt).toBe(Date.parse('2026-05-01T00:00:04Z'));
  });

  it('reads the price from the quote side when the token is quoted against another token', () => {
    const bop = list.find((p) => p.name === 'BOP / Bonk')!;
    expect(bop.side).toBe('quote');
    expect(bop.pair.symbol).toBe('BOP');
    expect(bop.priceUsd).toBeCloseTo(0.0000017483624587, 15);
    expect(bop.pair.priceUsd).toBeCloseTo(0.00001894175084, 13);
  });

  it('names the dex from the included list', () => {
    expect(list.find((p) => p.dex === 'raydium-clmm')!.dexName).toBe('Raydium (CLMM)');
    expect(list.find((p) => p.dex === 'letsbonk-fun')!.dexName).toBe('letsbonk.fun');
  });

  it('drops rows without the token and keeps unknowns as null', () => {
    const json = {
      data: [
        { attributes: { address: 'x', name: 'A / B' }, relationships: { base_token: { data: { id: 'solana_A' } }, quote_token: { data: { id: 'solana_B' } } } },
        {
          attributes: { address: 'y', name: 'Bonk / Foo', base_token_price_usd: null },
          relationships: { base_token: { data: { id: `solana_${BONK}` } }, quote_token: { data: { id: 'solana_F' } }, dex: { data: { id: 'newdex' } } },
        },
      ],
    };
    const [p] = parsePools(json, BONK);
    expect(parsePools(json, BONK)).toHaveLength(1);
    expect(p).toMatchObject({ dex: 'newdex', dexName: 'newdex', priceUsd: null, reserveUsd: null, trades24h: null, createdAt: null });
    expect(p!.pair.symbol).toBe('Foo');
  });
});
