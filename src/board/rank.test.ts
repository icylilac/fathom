import { describe, expect, it } from 'vitest';
import type { Confidence } from '../basis/coverage.ts';
import { trending } from './__fixtures__/make.ts';
import { rankRows } from './rank.ts';
import type { BoardRow } from './row.ts';

function row(sym: string, rank: number, under: number | null, gap: number | null, wall: number | null, confidence: Confidence = 'good'): BoardRow {
  return {
    token: trending(sym, { rank }),
    priceUsd: 1,
    waterlineUsd: 1,
    gap,
    underwaterPct: under,
    underwaterSupplyPct: null,
    knownPct: confidence === 'low' ? 2 : 30,
    confidence,
    wall: wall === null ? null : { priceUsd: 1 + wall, distance: wall, share: 0.2 },
    walls: wall === null ? 0 : 1,
    pricedWallets: 10,
    calls: 8,
  };
}

const rows = [
  row('a', 1, 40, -0.1, 0.5),
  row('b', 2, 90, -0.6, 0.2, 'low'),
  row('c', 3, 70, -0.4, null, 'partial'),
  row('d', 4, null, null, null),
  row('e', 5, 70, -0.2, 0.05),
];
const order = (list: BoardRow[]) => list.map((r) => r.token.mint).join('');

describe('rankRows', () => {
  it('puts the most underwater first, ties by trending rank, unknowns last', () => {
    expect(order(rankRows(rows, { trustFirst: false }))).toBe('bcead');
  });

  it('sinks low-coverage rows by default', () => {
    expect(order(rankRows(rows))).toBe('ceadb');
  });

  it('can drop low-coverage rows', () => {
    expect(order(rankRows(rows, { hideLow: true }))).toBe('cead');
  });

  it('sorts by gap, nearest wall or trending rank', () => {
    expect(order(rankRows(rows, { sort: 'gap' }))).toBe('ceadb');
    expect(order(rankRows(rows, { sort: 'wall' }))).toBe('eacdb');
    // Trending rank is CoinGecko's order; coverage doesn't move it.
    expect(order(rankRows(rows, { sort: 'trending' }))).toBe('abcde');
  });

  it('leaves the input alone', () => {
    const copy = [...rows];
    rankRows(rows);
    expect(rows).toEqual(copy);
  });
});
