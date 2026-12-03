import { describe, expect, it } from 'vitest';
import holdersJson from '../cg/__fixtures__/top_holders.json';
import tokenJson from '../cg/__fixtures__/token.json';
import tradersJson from '../cg/__fixtures__/top_traders.json';
import tapeJson from '../cg/__fixtures__/trades_range.json';
import { parseToken, parseTopHolders, parseTopTraders, parseTrades } from '../cg/parse.ts';
import { holder, trade } from './__fixtures__/make.ts';
import { buildBook, profileRange } from './book.ts';
import type { Position } from './types.ts';

describe('buildBook', () => {
  it('runs end to end on a synthetic book with a known answer', () => {
    const trades = [
      // Two wallets bought high and still hold: a wall at $2 and one at $4.
      trade('A', 'buy', 1000, 2),
      trade('B', 'buy', 3000, 4),
      // One wallet bought low: in profit.
      trade('C', 'buy', 1000, 0.5),
      // One wallet round-tripped: no position left.
      trade('D', 'buy', 500, 1),
      trade('D', 'sell', 500, 1.2),
      // One wallet sold tokens it had before the window.
      trade('E', 'sell', 200, 1),
      // Dust.
      trade('F', 'buy', 0.5, 1),
    ];
    const book = buildBook({ trades, holders: [holder('POOL', 5000, null, { label: 'Pool' })], priceUsd: 1, totalSupply: 20_000 });

    expect(book.positions.map((p) => p.wallet).sort()).toEqual(['A', 'B', 'C', 'POOL']);
    expect(book.coverage.knownAmount).toBe(5000);
    expect(book.coverage.knownPct).toBeCloseTo(25);
    expect(book.coverage.unpricedPct).toBeCloseTo(25);
    expect(book.confidence).toBe('good');
    expect(book.waterline.priceUsd).toBeCloseTo((1000 * 2 + 3000 * 4 + 1000 * 0.5) / 5000);
    expect(book.waterline.underwaterPct).toBeCloseTo(80);
    expect(book.walls.map((w) => w.priceUsd)).toEqual([expect.closeTo(2, 5), expect.closeTo(4, 5)]);
    expect(book.walls[1]!.strength).toBe(1);
    expect(book.unseenSellers).toBe(1);
    expect(book.profile.reduce((s, b) => s + b.amount, 0)).toBe(5000);
  });

  it('handles an empty tape', () => {
    const book = buildBook({ trades: [], priceUsd: 1, totalSupply: 1000 });
    expect(book.positions).toEqual([]);
    expect(book.waterline.priceUsd).toBeNull();
    expect(book.walls).toEqual([]);
    expect(book.profile).toEqual([]);
    expect(book.confidence).toBe('low');
  });

  it('runs on real CoinGecko responses', () => {
    const token = parseToken(tokenJson);
    const book = buildBook({
      trades: parseTrades(tapeJson, token.address).trades,
      holders: parseTopHolders(holdersJson),
      traders: parseTopTraders(tradersJson),
      priceUsd: token.priceUsd,
      totalSupply: token.totalSupply,
    });
    expect(book.positions.length).toBeGreaterThan(5);
    expect(book.coverage.knownPct).toBeGreaterThan(0);
    expect(book.coverage.knownPct).toBeLessThanOrEqual(100);
    expect(book.waterline.priceUsd).toBeGreaterThan(0);
    for (const w of book.walls) expect(w.priceUsd).toBeGreaterThan(token.priceUsd!);
  });
});

describe('profileRange', () => {
  const pos = (amount: number, avgBuyUsd: number): Position => ({ wallet: 'W', amount, amountSource: 'tape', avgBuyUsd, basisSource: 'tape', label: null });

  it('spans the book and includes the current price', () => {
    expect(profileRange([pos(100, 2), pos(100, 3)], 1)).toEqual([1, 3]);
  });

  it('trims the most extreme 1% of supply each side', () => {
    expect(profileRange([pos(1, 1e-9), pos(1000, 2), pos(1000, 3), pos(1, 1e9)], null)).toEqual([2, 3]);
  });

  it('widens a single price into a visible range', () => {
    const [lo, hi] = profileRange([pos(100, 2)], 2)!;
    expect(lo).toBeLessThan(2);
    expect(hi).toBeGreaterThan(2);
  });

  it('returns null with nothing priced', () => {
    expect(profileRange([], 1)).toBeNull();
  });
});
