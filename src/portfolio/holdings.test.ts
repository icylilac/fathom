import { describe, expect, it } from 'vitest';
import type { TokenMarket } from '../cg/types.ts';
import { splitPortfolio, sumHoldings, valueHoldings } from './holdings.ts';

const A = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const B = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const C = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const account = (pubkey: string, mint: string, amount: string, decimals = 6) => ({
  pubkey,
  account: { data: { parsed: { info: { mint, owner: 'me', tokenAmount: { amount, decimals } } } } },
});
const tokens = (prices: Record<string, number | null>) =>
  new Map(Object.entries(prices).map(([m, p]) => [m, { address: m, symbol: m.slice(0, 3), priceUsd: p } as TokenMarket]));

describe('sumHoldings', () => {
  it('adds accounts up by mint across both programs and drops empty ones', () => {
    const legacy = { value: [account('a1', A, '1500000'), account('a2', A, '500000'), account('b1', B, '0')] };
    const t22 = { value: [account('c1', C, '25000000')] };
    expect(sumHoldings([legacy, t22])).toEqual([
      { mint: A, amount: 2, accounts: 2 },
      { mint: C, amount: 25, accounts: 1 },
    ]);
  });
});

describe('valueHoldings and splitPortfolio', () => {
  const holdings = [
    { mint: A, amount: 100, accounts: 1 },
    { mint: B, amount: 1e6, accounts: 1 },
    { mint: C, amount: 0.5, accounts: 1 },
    { mint: 'unknown', amount: 5, accounts: 1 },
  ];
  const valued = valueHoldings(holdings, tokens({ [A]: 0.08, [B]: 0.00002, [C]: 1 }));

  it('values holdings biggest first, unpriced last', () => {
    expect(valued.map((v) => [v.mint, v.valueUsd])).toEqual([
      [B, 20],
      [A, 8],
      [C, 0.5],
      ['unknown', null],
    ]);
  });

  it('reads the top few in full and leaves dust and unpriced tokens aside', () => {
    const s = splitPortfolio(valued, 1);
    expect(s.top.map((v) => v.mint)).toEqual([B]);
    expect(s.rest.map((v) => v.mint)).toEqual([A, C]);
    expect(s.unpriced.map((v) => v.mint)).toEqual(['unknown']);
    expect(s.totalUsd).toBeCloseTo(28.5);
  });
});
