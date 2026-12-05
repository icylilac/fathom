import { describe, expect, it } from 'vitest';
import { holder, trade, trader } from './__fixtures__/make.ts';
import { lookupWallet } from './lookup.ts';

describe('lookupWallet', () => {
  it('prefers a top holder with a buy price', () => {
    const l = lookupWallet('A', {
      holders: [holder('A', 500, 0.2, { rank: 3 })],
      traders: [trader('A', 0.3, 400, { realizedPnlUsd: 99 })],
      trades: [trade('A', 'buy', 10, 0.5)],
    });
    expect(l).toMatchObject({ source: 'holder', avgBuyUsd: 0.2, amount: 500, holderRank: 3, isTrader: true, realizedUsd: 99 });
    expect(l.tape?.amount).toBe(10);
  });

  it('falls back to top traders, then the tape', () => {
    expect(lookupWallet('A', { holders: [holder('A', 500, null)], traders: [trader('A', 0.3, null)] })).toMatchObject({
      source: 'trader',
      avgBuyUsd: 0.3,
      amount: 500,
    });
    expect(lookupWallet('B', { holders: [], traders: [], trades: [trade('B', 'buy', 10, 2), trade('B', 'sell', 5, 3)] })).toMatchObject({
      source: 'tape',
      avgBuyUsd: 2,
      amount: 5,
      realizedUsd: 5,
    });
  });

  it('ignores other wallets on the tape', () => {
    const l = lookupWallet('A', { trades: [trade('B', 'buy', 10, 2)] });
    expect(l).toMatchObject({ source: null, avgBuyUsd: null, tape: null });
  });

  it('says when a wallet is listed but unpriced, or sold out on the tape', () => {
    expect(lookupWallet('A', { holders: [holder('A', 500, null, { rank: 1 })] })).toMatchObject({ source: null, amount: 500, holderRank: 1 });
    const l = lookupWallet('A', { trades: [trade('A', 'buy', 10, 2), trade('A', 'sell', 10, 3)] });
    expect(l.source).toBeNull();
    expect(l.tape?.realizedUsd).toBe(10);
  });

  it('copes with missing lists, as for tokens without top traders', () => {
    expect(lookupWallet('A', { holders: null, traders: null })).toMatchObject({ source: null, holderRank: null, isTrader: false });
  });
});
