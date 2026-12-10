import { describe, expect, it } from 'vitest';
import type { WalletPosition } from '../analysis/position.ts';
import type { Position } from '../basis/types.ts';
import { portfolioRow, portfolioTotals } from './row.ts';

const ME = 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB';
const pos = (wallet: string, amount: number, avgBuyUsd: number): Position => ({
  wallet,
  amount,
  amountSource: 'holder',
  avgBuyUsd,
  basisSource: 'holder',
  label: null,
});

const analysis = {
  token: { address: 'M', symbol: 'U', name: 'Useless', image: null, priceUsd: 2 } as never,
  positions: [pos('a', 100, 1), pos('b', 100, 3), pos('c', 200, 4)],
  waterline: { priceUsd: 3, underwaterAmount: 300, underwaterPct: 75, underwaterSupplyPct: null, gap: -1 / 3 },
  walls: [{ priceUsd: 3.5, lo: 3, hi: 4, amount: 300, holders: 2, share: 1, supplyPct: null, strength: 1, distance: 0.75 }],
  traders: null,
  candles: [],
  confidence: 'good' as const,
};

const position = (balance: number, avgBuyUsd: number | null): WalletPosition =>
  ({ wallet: ME, balance, accounts: 1, avgBuyUsd, source: avgBuyUsd === null ? null : 'tape', realizedUsd: null }) as unknown as WalletPosition;

describe('portfolioRow', () => {
  it('places the wallet on the token: value, P/L, rank, avg entry and next wall', () => {
    const r = portfolioRow(analysis, position(10, 1.5));
    expect(r.valueUsd).toBe(20);
    expect(r.unrealizedUsd).toBeCloseTo(5);
    expect(r.returnPct).toBeCloseTo(1 / 3);
    expect(r.boughtLowerThanPct).toBeCloseTo(75);
    expect(r.avgEntryUsd).toBe(3);
    expect(r.nextWallUsd).toBe(3.5);
  });

  it('keeps the value without a known buy price', () => {
    const r = portfolioRow(analysis, position(10, null));
    expect(r).toMatchObject({ valueUsd: 20, avgBuyUsd: null, unrealizedUsd: null, boughtLowerThanPct: null });
  });
});

describe('portfolioTotals', () => {
  it('adds up value, and cost and P/L where the buy price is known', () => {
    const t = portfolioTotals([portfolioRow(analysis, position(10, 1.5)), portfolioRow(analysis, position(5, null))]);
    expect(t).toEqual({ valueUsd: 30, costUsd: 15, unrealizedUsd: 5, known: 1 });
  });
});
