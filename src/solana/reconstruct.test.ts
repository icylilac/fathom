import { describe, expect, it } from 'vitest';
import type { Candle } from '../cg/types.ts';
import type { TxChange } from './parse.ts';
import { reconstruct } from './reconstruct.ts';

const DAY = 86400;
let slot = 0;
const tx = (day: number, before: number, after: number, quote: { usd?: number; sol?: number } = {}): TxChange => ({
  signature: `s${++slot}`,
  slot,
  time: day * DAY * 1000 + 1000,
  failed: false,
  tokenBefore: before,
  tokenAfter: after,
  sol: quote.sol ?? 0,
  usd: quote.usd ?? 0,
});
const flat = (price: number): Candle[] => Array.from({ length: 30 }, (_, d) => ({ t: d * DAY, o: price, h: price, l: price, c: price, v: 1 }));

describe('reconstruct', () => {
  it('averages dollar, SOL and transfer buys and books a sale', () => {
    const changes = [
      tx(1, 0, 100, { usd: -100 }), // $1.00
      tx(2, 100, 300, { sol: -2 }), // 2 SOL × $50 / 200 = $0.50
      tx(3, 300, 200, { usd: 150 }), // sell 100 at $1.50 against a $0.6667 average
      tx(4, 200, 210), // transfer in, valued at the $2 market
    ];
    const r = reconstruct({ changes, reachedStart: true }, { token: flat(2), sol: flat(50) }, 'W', 210);
    expect(r.fills.map((f) => f.priceSource)).toEqual(['usd', 'sol', 'usd', 'market']);
    expect(r.heldSeen).toBeCloseTo(210);
    // 200 left at 0.6667, plus 10 at $2.
    expect(r.avgBuyUsd).toBeCloseTo((200 * (200 / 300) + 10 * 2) / 210);
    expect(r.realizedUsd).toBeCloseTo(100 * (1.5 - 200 / 300));
    expect(r.explained).toBe(1);
    expect(r.complete).toBe(true);
    expect(r.pricedBy.usd).toBeCloseTo(100 / 310);
    expect(r.pricedBy.sol).toBeCloseTo(200 / 310);
    expect(r.pricedBy.market).toBeCloseTo(10 / 310);
    expect(r.firstBuy).toBe(changes[0]!.time);
  });

  it('works from newest-first input', () => {
    const changes = [tx(1, 0, 100, { usd: -100 }), tx(2, 100, 50, { usd: 100 })].reverse();
    const r = reconstruct({ changes, reachedStart: true }, { token: [], sol: [] }, 'W', 50);
    expect(r.avgBuyUsd).toBeCloseTo(1);
    expect(r.realizedUsd).toBeCloseTo(50);
  });

  it('reports a partial history: only what was seen is explained', () => {
    // The wallet held 1,000 before the window we read; we only saw a buy of 250.
    const r = reconstruct({ changes: [tx(5, 1000, 1250, { usd: -500 })], reachedStart: false }, { token: [], sol: [] }, 'W', 1250);
    expect(r.avgBuyUsd).toBeCloseTo(2);
    expect(r.explained).toBeCloseTo(0.2);
    expect(r.complete).toBe(false);
  });

  it('does not count a history that reached the start but misses most of the balance', () => {
    const r = reconstruct({ changes: [tx(5, 0, 10, { usd: -10 })], reachedStart: true }, { token: [], sol: [] }, 'W', 100);
    expect(r.complete).toBe(false);
  });

  it('keeps buys it cannot price out of the basis and counts them', () => {
    const r = reconstruct({ changes: [tx(1, 0, 100, { usd: -100 }), tx(2, 100, 150)], reachedStart: true }, { token: [], sol: [] }, 'W', 150);
    expect(r.avgBuyUsd).toBeCloseTo(1);
    expect(r.unpricedBuys).toBe(50);
    expect(r.explained).toBeCloseTo(100 / 150);
  });

  it('handles an empty history', () => {
    const r = reconstruct({ changes: [], reachedStart: false }, { token: [], sol: [] }, 'W', 10);
    expect(r).toMatchObject({ avgBuyUsd: null, heldSeen: 0, explained: 0, firstBuy: null, complete: false });
  });
});
