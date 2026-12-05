import { describe, expect, it } from 'vitest';
import type { WalletPosition } from '../analysis/position.ts';
import type { Position } from '../basis/types.ts';
import type { TokenMarket } from '../cg/types.ts';
import { parsePrice, standView } from './standView.ts';

const pos = (wallet: string, amount: number, avgBuyUsd: number | null): Position => ({
  wallet,
  amount,
  amountSource: 'holder',
  avgBuyUsd,
  basisSource: avgBuyUsd === null ? null : 'holder',
  label: null,
});

const analysis = {
  token: { priceUsd: 1 } as TokenMarket,
  positions: [pos('A', 100, 0.5), pos('B', 100, 2)],
  waterline: { priceUsd: 1.25, underwaterAmount: 100, underwaterPct: 50, underwaterSupplyPct: null, gap: -0.2 },
  walls: [],
  traders: null,
  candles: [],
};

const position = (over: Partial<WalletPosition>): WalletPosition => ({
  wallet: 'ME',
  balance: 10,
  accounts: 1,
  listed: { source: null, avgBuyUsd: null, amount: null, realizedUsd: null, holderRank: null, isTrader: false, tape: null },
  avgBuyUsd: 1.5,
  source: 'rpc',
  realizedUsd: null,
  firstBuy: null,
  reconstruction: null,
  history: null,
  calls: { rpc: 1, cg: 0 },
  ...over,
});

describe('standView', () => {
  it('measures from the wallet’s own basis', () => {
    const v = standView(analysis, position({}), null);
    expect(v.empty).toBe(false);
    expect(v.position.source).toBe('rpc');
    expect(v.stand!.rank!.boughtLowerThan).toBe(50);
    expect(v.stand!.pnl!.underwater).toBe(true);
  });

  it('swaps in a typed price as a manual basis', () => {
    const v = standView(analysis, position({ avgBuyUsd: null, source: null }), 0.25);
    expect(v.position).toMatchObject({ source: 'manual', avgBuyUsd: 0.25 });
    expect(v.stand!.rank!.boughtLowerThan).toBe(100);
  });

  it('has nothing to place for an empty wallet or a missing price', () => {
    expect(standView(analysis, position({ balance: 0 }), null)).toMatchObject({ empty: true, stand: null });
    expect(standView(analysis, position({ avgBuyUsd: null, source: null }), null).stand).toBeNull();
  });
});

describe('parsePrice', () => {
  it('reads the ways people type a price', () => {
    expect(parsePrice('0.0012')).toBe(0.0012);
    expect(parsePrice(' $0.5 ')).toBe(0.5);
    expect(parsePrice('1,250.5')).toBe(1250.5);
    expect(parsePrice('.25')).toBe(0.25);
    expect(parsePrice('2e-6')).toBe(2e-6);
  });

  it('rejects anything else', () => {
    for (const t of ['', 'abc', '0', '-1', '1.2.3', '$']) expect(parsePrice(t), t).toBeNull();
  });
});
