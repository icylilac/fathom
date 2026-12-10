import { describe, expect, it } from 'vitest';
import type { Wall } from '../basis/walls.ts';
import type { Candle } from '../cg/types.ts';
import { candlesInRange, dragPrice, nearestIndex, nudgePrice, priceDomain, spreadLabels, wallsInView } from './chartModel.ts';

const candle = (l: number, h: number): Candle => ({ t: 1, o: l, h, l, c: h, v: 0 });
const wall = (priceUsd: number): Wall => ({ priceUsd, lo: priceUsd, hi: priceUsd, amount: 1, holders: 1, share: 1, supplyPct: null, strength: 1, distance: 0 });

describe('priceDomain', () => {
  it('covers candles, the price, the waterline and nearby walls', () => {
    const [lo, hi] = priceDomain({ candles: [candle(1, 2)], priceUsd: 1.5, waterlineUsd: 3, walls: [wall(4)] })!;
    expect(lo).toBeLessThan(1);
    expect(hi).toBeGreaterThan(4);
  });

  it('leaves out walls far beyond the traded range', () => {
    const [, hi] = priceDomain({ candles: [candle(1, 2)], priceUsd: 1.5, waterlineUsd: null, walls: [wall(1000)] })!;
    expect(hi).toBeLessThan(3);
  });

  it('stretches to show your buy price when it is within reach', () => {
    const [lo] = priceDomain({ candles: [candle(1, 2)], priceUsd: 1.5, waterlineUsd: null, walls: [], youUsd: 0.4 })!;
    expect(lo).toBeLessThan(0.4);
    const [lo2, hi2] = priceDomain({ candles: [candle(1, 2)], priceUsd: 1.5, waterlineUsd: null, walls: [], youUsd: 0.001 })!;
    expect(lo2).toBeGreaterThan(0.5);
    expect(hi2).toBeLessThan(3);
    expect(priceDomain({ candles: [candle(1, 2)], priceUsd: 1.5, waterlineUsd: null, walls: [], youUsd: 500 })![1]).toBeLessThan(3);
  });

  it('works from the waterline alone and returns null with nothing to show', () => {
    expect(priceDomain({ candles: [], priceUsd: null, waterlineUsd: 2, walls: [] })).not.toBeNull();
    expect(priceDomain({ candles: [], priceUsd: null, waterlineUsd: null, walls: [] })).toBeNull();
  });
});

describe('wallsInView', () => {
  it('splits walls drawn from walls above the chart', () => {
    const { shown, above } = wallsInView([wall(2), wall(50)], [1, 10]);
    expect(shown.map((w) => w.priceUsd)).toEqual([2]);
    expect(above.map((w) => w.priceUsd)).toEqual([50]);
  });
});

describe('spreadLabels', () => {
  it('keeps labels apart and in input order', () => {
    expect(spreadLabels([50, 40, 45], 10, 0, 200)).toEqual([60, 40, 50]);
  });

  it('pushes a stack back up from the bottom edge', () => {
    expect(spreadLabels([195, 198], 10, 0, 200)).toEqual([190, 200]);
  });

  it('leaves spaced labels alone', () => {
    expect(spreadLabels([10, 100], 10, 0, 200)).toEqual([10, 100]);
  });
});

describe('nearestIndex', () => {
  it('finds the closest point for the hover crosshair', () => {
    expect(nearestIndex([0, 10, 20, 30], 14)).toBe(1);
    expect(nearestIndex([0, 10, 20, 30], 16)).toBe(2);
    expect(nearestIndex([0, 10, 20, 30], -5)).toBe(0);
    expect(nearestIndex([0, 10, 20, 30], 99)).toBe(3);
    expect(nearestIndex([5], 0)).toBe(0);
    expect(nearestIndex([], 0)).toBeNull();
  });
});

describe('dragPrice', () => {
  // 0 at the bottom (400px) to 10 at the top (0px).
  const toPx = (v: number) => 400 - v * 40;
  const fromPx = (px: number) => (400 - px) / 40;
  const domain: [number, number] = [0, 10];

  it('reads the price under the pointer, inside the domain', () => {
    expect(dragPrice(200, toPx, fromPx, domain).priceUsd).toBe(5);
    expect(dragPrice(-50, toPx, fromPx, domain).priceUsd).toBe(10);
    expect(dragPrice(900, toPx, fromPx, domain).priceUsd).toBe(0);
  });

  it('snaps onto the closest target within reach', () => {
    const targets = [
      { priceUsd: 5.1, label: 'Avg entry' },
      { priceUsd: 5.3, label: 'Wall' },
    ];
    const r = dragPrice(198, toPx, fromPx, domain, targets);
    expect(r.priceUsd).toBe(5.1);
    expect(r.snapped?.label).toBe('Avg entry');
    expect(dragPrice(150, toPx, fromPx, domain, targets).snapped).toBeNull();
  });
});

describe('nudgePrice', () => {
  it('steps 1%, or 10% with Shift, and stays in the domain', () => {
    expect(nudgePrice(100, 1, false, [1, 1000])).toBeCloseTo(101);
    expect(nudgePrice(100, -1, true, [1, 1000])).toBeCloseTo(100 / 1.1);
    expect(nudgePrice(990, 1, true, [1, 1000])).toBe(1000);
  });
});

describe('candlesInRange', () => {
  const day = 86400;
  const candles = Array.from({ length: 31 }, (_, i) => ({ t: i * day, o: 1, h: 1, l: 1, c: 1, v: 0 }));

  it('keeps the last 7 or 30 days, counted from the newest candle', () => {
    expect(candlesInRange(candles, '7d').map((c) => c.t / day)).toEqual([23, 24, 25, 26, 27, 28, 29, 30]);
    expect(candlesInRange(candles, '30d')).toHaveLength(31);
    expect(candlesInRange([], '7d')).toEqual([]);
  });
});
