import { describe, expect, it } from 'vitest';
import type { Listed } from '../basis/lookup.ts';
import type { TapePosition } from '../basis/types.ts';
import type { Reconstruction } from '../solana/reconstruct.ts';
import { basisConfidence, basisNote, pricingNote, standNotes } from './standNotes.ts';

const listed = (tape: Partial<TapePosition> | null = null): Listed => ({
  source: null,
  avgBuyUsd: null,
  amount: null,
  realizedUsd: null,
  holderRank: null,
  isTrader: false,
  tape: tape ? { wallet: 'W', amount: 0, avgBuyUsd: 1, bought: 0, boughtUsd: 0, sold: 0, unseenSold: 0, realizedUsd: 0, trades: 1, ...tape } : null,
});

const recon = (over: Partial<Reconstruction>): Reconstruction => ({
  fills: [],
  avgBuyUsd: 1,
  realizedUsd: 0,
  heldSeen: 0,
  explained: 1,
  pricedBy: { usd: 0, sol: 0, market: 0 },
  unpricedBuys: 0,
  firstBuy: null,
  complete: true,
  ...over,
});

const history = { accounts: ['A'], skippedAccounts: 0, signatures: 12, moreSignatures: false, reachedStart: true, read: 5 };

describe('basisConfidence', () => {
  it('trusts CoinGecko’s full-history averages', () => {
    expect(basisConfidence({ balance: 1, source: 'holder', listed: listed(), reconstruction: null, history: null })).toBe('good');
    expect(basisConfidence({ balance: 1, source: 'trader', listed: listed(), reconstruction: null, history: null })).toBe('good');
  });

  it('grades the tape by how much of the balance it explains', () => {
    const at = (amount: number, unseenSold = 0) =>
      basisConfidence({ balance: 100, source: 'tape', listed: listed({ amount, unseenSold }), reconstruction: null, history: null });
    expect(at(100)).toBe('good');
    expect(at(100, 5)).toBe('partial');
    expect(at(60)).toBe('partial');
    expect(at(10)).toBe('low');
  });

  it('grades a rebuilt basis by completeness', () => {
    const at = (r: Partial<Reconstruction>) => basisConfidence({ balance: 100, source: 'rpc', listed: listed(), reconstruction: recon(r), history });
    expect(at({ complete: true })).toBe('good');
    expect(at({ complete: true, pricedBy: { usd: 0, sol: 0.2, market: 0.8 } })).toBe('partial');
    expect(at({ complete: false, explained: 0.7 })).toBe('partial');
    expect(at({ complete: false, explained: 0.2 })).toBe('low');
  });

  it('marks a typed-in price as manual and no price as low', () => {
    expect(basisConfidence({ balance: 1, source: 'manual', listed: listed(), reconstruction: null, history: null })).toBe('manual');
    expect(basisConfidence({ balance: 1, source: null, listed: listed(), reconstruction: null, history: null })).toBe('low');
  });
});

describe('basisNote', () => {
  it('says where the price came from and how complete it is', () => {
    expect(basisNote({ balance: 1, source: 'holder', listed: listed(), reconstruction: null, history: null })).toMatch(/CoinGecko top holders.*every buy/);
    expect(basisNote({ balance: 100, source: 'tape', listed: listed({ amount: 40, unseenSold: 3 }), reconstruction: null, history: null })).toMatch(
      /last 30 days only, covering 40% of your balance\. It also sold tokens bought before/,
    );
    expect(basisNote({ balance: 100, source: 'rpc', listed: listed(), reconstruction: recon({}), history })).toMatch(/whole balance/);
    expect(
      basisNote({
        balance: 100,
        source: 'rpc',
        listed: listed(),
        reconstruction: recon({ complete: false, explained: 0.3 }),
        history: { ...history, moreSignatures: true },
      }),
    ).toMatch(/of 12\+ transactions, which explain 30% of your balance/);
    expect(basisNote({ balance: 1, source: null, listed: listed(), reconstruction: null, history: null })).toMatch(/Enter your own/);
  });
});

describe('pricingNote', () => {
  it('lists how each buy was valued', () => {
    const note = pricingNote({
      balance: 1,
      source: 'rpc',
      listed: listed(),
      reconstruction: recon({ pricedBy: { usd: 0.5, sol: 0.25, market: 0.25 }, unpricedBuys: 3 }),
      history,
    });
    expect(note).toMatch(/50% from the USDC or USDT paid, 25% from the SOL paid.*25% at the market price/);
    expect(note).toMatch(/left out/);
    expect(pricingNote({ balance: 1, source: 'holder', listed: listed(), reconstruction: null, history: null })).toBeNull();
  });
});

describe('standNotes', () => {
  it('always ends by saying nothing was signed', () => {
    const notes = standNotes({ balance: 1, source: 'manual', listed: listed(), reconstruction: null, history: null }, null, null);
    expect(notes.at(-1)).toMatch(/never asked to sign/);
  });

  it('mentions skipped accounts and how much of the market was compared', () => {
    const notes = standNotes(
      { balance: 1, source: 'rpc', listed: listed(), reconstruction: recon({}), history: { ...history, skippedAccounts: 2 } },
      { rank: { boughtLowerThan: 50, boughtHigherThan: 50, wallets: 1234, pricedAmount: 1 } } as never,
      7.1,
    );
    expect(notes.join(' ')).toMatch(/2 smaller token accounts/);
    expect(notes.join(' ')).toMatch(/1,234 wallets with a known buy price, 7\.1% of supply/);
  });
});
