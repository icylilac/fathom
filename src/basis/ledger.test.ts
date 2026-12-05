import { describe, expect, it } from 'vitest';
import { trade } from './__fixtures__/make.ts';
import { chronological, replayTape } from './ledger.ts';

describe('replayTape', () => {
  it('averages the cost of several buys', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'buy', 300, 2)]).get('A')!;
    expect(p.amount).toBe(400);
    expect(p.avgBuyUsd).toBeCloseTo(1.75);
    expect(p.bought).toBe(400);
    expect(p.boughtUsd).toBeCloseTo(700);
  });

  it('keeps the average when a sell reduces the position', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'buy', 100, 3), trade('A', 'sell', 150, 10)]).get('A')!;
    expect(p.amount).toBe(50);
    expect(p.avgBuyUsd).toBeCloseTo(2);
    expect(p.unseenSold).toBe(0);
  });

  it('closes the position on a full sell and starts fresh on the next buy', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'sell', 100, 2), trade('A', 'buy', 10, 5)]).get('A')!;
    expect(p.amount).toBe(10);
    expect(p.avgBuyUsd).toBeCloseTo(5);
  });

  it('replays in time order even when the tape comes newest first', () => {
    const buy = trade('A', 'buy', 100, 1);
    const sell = trade('A', 'sell', 40, 2);
    const p = replayTape([sell, buy]).get('A')!;
    expect(p.amount).toBe(60);
    expect(p.unseenSold).toBe(0);
  });

  it('separates wallets', () => {
    const m = replayTape([trade('A', 'buy', 1, 1), trade('B', 'buy', 2, 4)]);
    expect(m.get('A')!.avgBuyUsd).toBe(1);
    expect(m.get('B')!.avgBuyUsd).toBe(4);
  });

  it('skips anomalous prints and empty trades', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'buy', 100, 1000, { anomalous: true }), trade('A', 'buy', 0, 5)]).get('A')!;
    expect(p.amount).toBe(100);
    expect(p.avgBuyUsd).toBe(1);
    expect(p.trades).toBe(1);
  });
});

describe('realized profit and loss', () => {
  it('books each sell against the average cost at the time', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'buy', 100, 3), trade('A', 'sell', 50, 4), trade('A', 'sell', 50, 1)]).get('A')!;
    // Average cost 2: +2 × 50, then −1 × 50.
    expect(p.realizedUsd).toBeCloseTo(50);
    expect(p.avgBuyUsd).toBeCloseTo(2);
  });

  it('only counts the part of a sell that was seen bought', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'sell', 300, 2)]).get('A')!;
    expect(p.realizedUsd).toBeCloseTo(100);
  });

  it('realizes nothing on a transfer out but still reduces the position', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'sell', 40, 9, { transfer: true })]).get('A')!;
    expect(p.realizedUsd).toBe(0);
    expect(p.amount).toBe(60);
    expect(p.avgBuyUsd).toBe(1);
  });

  it('applies a transfer out even when it has no price', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'sell', 40, 0, { transfer: true })]).get('A')!;
    expect(p.amount).toBe(60);
  });
});

describe('chronological', () => {
  it('puts a buy before a sell in the same second', () => {
    const sell = trade('A', 'sell', 5, 1, { timestamp: 50 });
    const buy = trade('A', 'buy', 5, 1, { timestamp: 50 });
    expect(chronological([sell, buy]).map((t) => t.side)).toEqual(['buy', 'sell']);
  });
});

describe('sells the tape never saw bought', () => {
  it('records a sell with no seen buys as unseen inventory and leaves no position', () => {
    const p = replayTape([trade('A', 'sell', 500, 2)]).get('A')!;
    expect(p.amount).toBe(0);
    expect(p.avgBuyUsd).toBeNull();
    expect(p.unseenSold).toBe(500);
  });

  it('records only the excess when a sell is larger than what was bought', () => {
    const p = replayTape([trade('A', 'buy', 100, 1), trade('A', 'sell', 250, 2)]).get('A')!;
    expect(p.amount).toBe(0);
    expect(p.unseenSold).toBe(150);
  });

  it('treats float dust left after a full sell as closed', () => {
    const p = replayTape([trade('A', 'buy', 0.1, 1), trade('A', 'buy', 0.2, 1), trade('A', 'sell', 0.3, 1)]).get('A')!;
    expect(p.amount).toBe(0);
    expect(p.avgBuyUsd).toBeNull();
  });
});
