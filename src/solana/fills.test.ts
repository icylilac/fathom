import { describe, expect, it } from 'vitest';
import type { Candle } from '../cg/types.ts';
import { fillsToTrades, priceAt, priceFill, toFill, type Fill } from './fills.ts';
import type { TxChange } from './parse.ts';

const DAY = 86400;
const change = (over: Partial<TxChange>): TxChange => ({
  signature: 's',
  slot: 1,
  time: 10 * DAY * 1000,
  failed: false,
  tokenBefore: 0,
  tokenAfter: 0,
  sol: 0,
  usd: 0,
  ...over,
});
const candle = (day: number, price: number): Candle => ({ t: day * DAY, o: price, h: price, l: price, c: price, v: 1 });

describe('toFill', () => {
  it('reads a dollar-quoted buy and a SOL-quoted sell', () => {
    expect(toFill(change({ tokenAfter: 100, usd: -7 }))).toMatchObject({ side: 'buy', amount: 100, quote: 'usd', quoteAmount: 7 });
    expect(toFill(change({ tokenBefore: 100, tokenAfter: 40, sol: 0.5 }))).toMatchObject({ side: 'sell', amount: 60, quote: 'sol', quoteAmount: 0.5 });
  });

  it('prefers dollars when both moved the right way', () => {
    expect(toFill(change({ tokenAfter: 1, usd: -3, sol: -0.01 }))!.quote).toBe('usd');
  });

  it('calls it a transfer when nothing went the other way', () => {
    // Fees and tips leave a little SOL; tokens arriving with SOL also arriving is not a purchase.
    expect(toFill(change({ tokenAfter: 5, sol: -0.0002 }))!.quote).toBeNull();
    expect(toFill(change({ tokenAfter: 5, sol: 2 }))!.quote).toBeNull();
    expect(toFill(change({ tokenBefore: 5, tokenAfter: 0, usd: -10 }))!.quote).toBeNull();
  });

  it('skips failed transactions, unknown times and no change', () => {
    expect(toFill(change({ tokenAfter: 5, failed: true }))).toBeNull();
    expect(toFill(change({ tokenAfter: 5, time: null }))).toBeNull();
    expect(toFill(change({ tokenBefore: 5, tokenAfter: 5, usd: -3 }))).toBeNull();
  });
});

describe('priceAt', () => {
  const candles = [candle(1, 3), candle(2, 6), candle(3, 9)];

  it('finds the candle covering a time, in either order', () => {
    expect(priceAt(candles, (2 * DAY + 100) * 1000)).toBe(6);
    expect(priceAt([...candles].reverse(), (2 * DAY + 100) * 1000)).toBe(6);
    expect(priceAt(candles, (3 * DAY + DAY - 1) * 1000)).toBe(9);
  });

  it('uses the typical price of the candle', () => {
    expect(priceAt([{ t: 0, o: 1, h: 4, l: 1, c: 1, v: 1 }], 1000)).toBe(2);
  });

  it('returns null outside the candles', () => {
    expect(priceAt(candles, 0)).toBeNull();
    expect(priceAt(candles, 4 * DAY * 1000)).toBeNull();
    expect(priceAt([], 1)).toBeNull();
  });
});

describe('priceFill', () => {
  const history = { token: [candle(10, 0.07)], sol: [candle(10, 56)] };
  const fill = (over: Partial<Fill>): Fill => ({
    signature: 's',
    time: (10 * DAY + 60) * 1000,
    side: 'buy',
    amount: 1000,
    quote: null,
    quoteAmount: null,
    priceUsd: null,
    priceSource: null,
    ...over,
  });

  it('prices from the dollar side', () => {
    expect(priceFill(fill({ quote: 'usd', quoteAmount: 68 }), history)).toMatchObject({ priceUsd: 0.068, priceSource: 'usd' });
  });

  it('prices from the SOL side at that day’s SOL price', () => {
    const f = priceFill(fill({ quote: 'sol', quoteAmount: 1.25 }), history);
    expect(f.priceSource).toBe('sol');
    expect(f.priceUsd).toBeCloseTo(0.07);
  });

  it('values a transfer at the market price', () => {
    expect(priceFill(fill({}), history)).toMatchObject({ priceUsd: 0.07, priceSource: 'market' });
  });

  it('falls back to the market when a quote is far off it, or SOL has no candle', () => {
    expect(priceFill(fill({ quote: 'usd', quoteAmount: 5000 }), history)).toMatchObject({ priceUsd: 0.07, priceSource: 'market' });
    expect(priceFill(fill({ quote: 'sol', quoteAmount: 1 }), { token: history.token, sol: [] })).toMatchObject({ priceSource: 'market' });
  });

  it('leaves a fill unpriced when there is nothing to go on', () => {
    expect(priceFill(fill({}), { token: [], sol: [] })).toMatchObject({ priceUsd: null, priceSource: null });
  });
});

describe('fillsToTrades', () => {
  const base = { signature: 's', time: 1000, quote: null, quoteAmount: null } as const;

  it('makes tape trades, marking unquoted sells as transfers', () => {
    const trades = fillsToTrades(
      [
        { ...base, side: 'buy', amount: 10, quote: 'usd', quoteAmount: 20, priceUsd: 2, priceSource: 'usd' },
        { ...base, side: 'sell', amount: 4, priceUsd: 3, priceSource: 'market' },
        { ...base, side: 'sell', amount: 1, quote: 'sol', quoteAmount: 0.1, priceUsd: 5, priceSource: 'sol' },
      ],
      'W',
    );
    expect(trades.map((t) => [t.side, t.amount, t.priceUsd, t.transfer])).toEqual([
      ['buy', 10, 2, false],
      ['sell', 4, 3, true],
      ['sell', 1, 5, false],
    ]);
    expect(trades.every((t) => t.wallet === 'W' && !t.anomalous)).toBe(true);
  });

  it('drops buys with no price and keeps unpriced sells as transfers', () => {
    const trades = fillsToTrades(
      [
        { ...base, side: 'buy', amount: 10, priceUsd: null, priceSource: null },
        { ...base, side: 'sell', amount: 4, priceUsd: null, priceSource: null },
      ],
      'W',
    );
    expect(trades).toHaveLength(1);
    expect(trades[0]).toMatchObject({ side: 'sell', transfer: true, priceUsd: 0 });
  });
});
