import { describe, expect, it } from 'vitest';
import chart from './__fixtures__/holders_chart.json';
import ohlcv from './__fixtures__/ohlcv_day.json';
import { parseHoldersChart, parseOhlcv } from './parse.ts';

describe('parseOhlcv', () => {
  it('returns candles oldest first with sane prices', () => {
    const c = parseOhlcv(ohlcv);
    expect(c.length).toBeGreaterThan(0);
    for (let i = 1; i < c.length; i++) expect(c[i]!.t).toBeGreaterThan(c[i - 1]!.t);
    for (const k of c) expect(k.h).toBeGreaterThanOrEqual(k.l);
  });
});

describe('parseHoldersChart', () => {
  it('returns holder counts in time order', () => {
    const p = parseHoldersChart(chart);
    expect(p.length).toBeGreaterThan(1);
    expect(p[0]!.holders).toBeGreaterThan(0);
    expect(p.at(-1)!.t).toBeGreaterThan(p[0]!.t);
  });
});
