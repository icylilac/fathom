import { describe, expect, it } from 'vitest';
import type { Position } from '../basis/types.ts';
import { underwaterAt, wallsPassed, whatIf, whatIfJumps, whatIfLines, youAt } from './whatIf.ts';

const pos = (amount: number, avgBuyUsd: number | null): Position => ({
  wallet: `w${amount}-${avgBuyUsd}`,
  amount,
  amountSource: 'holder',
  avgBuyUsd,
  basisSource: avgBuyUsd === null ? null : 'holder',
  label: null,
});

const book = [pos(100, 1), pos(300, 2), pos(600, 4), pos(1000, null)];

describe('underwaterAt', () => {
  it('counts the priced supply bought above the price', () => {
    expect(underwaterAt(book, 0.5)).toBe(100);
    expect(underwaterAt(book, 1.5)).toBe(90);
    expect(underwaterAt(book, 3)).toBe(60);
    expect(underwaterAt(book, 5)).toBe(0);
  });

  it('treats a holder exactly at the price as even, not underwater', () => {
    expect(underwaterAt(book, 4)).toBe(0);
  });

  it('is null when nothing is priced', () => {
    expect(underwaterAt([pos(5, null)], 1)).toBeNull();
    expect(underwaterAt([], 1)).toBeNull();
  });
});

describe('wallsPassed', () => {
  const walls = [
    { priceUsd: 2, share: 0.3 },
    { priceUsd: 3, share: 0.2 },
    { priceUsd: 6, share: 0.1 },
  ];

  it('lists the walls a rally goes through, and the ones still ahead', () => {
    const r = wallsPassed(walls, 1, 3);
    expect(r.crossed.map((w) => w.priceUsd)).toEqual([2, 3]);
    expect(r.left.map((w) => w.priceUsd)).toEqual([6]);
    expect(r.crossedShare).toBeCloseTo(0.5);
  });

  it('crosses nothing on the way down, and keeps every wall ahead', () => {
    const r = wallsPassed(walls, 1, 0.5);
    expect(r.crossed).toEqual([]);
    expect(r.left).toHaveLength(3);
    expect(r.crossedShare).toBe(0);
  });
});

describe('youAt', () => {
  it('values the position at the target, against the average and today', () => {
    const r = youAt(1000, 2, 1, 3)!;
    expect(r.valueUsd).toBe(3000);
    expect(r.unrealizedUsd).toBe(1000);
    expect(r.returnPct).toBeCloseTo(0.5);
    expect(r.changeUsd).toBe(2000);
  });

  it('is null without a balance, a basis or prices', () => {
    expect(youAt(0, 2, 1, 3)).toBeNull();
    expect(youAt(10, 0, 1, 3)).toBeNull();
    expect(youAt(10, 2, 0, 3)).toBeNull();
  });
});

describe('whatIf', () => {
  const walls = [
    { priceUsd: 2, share: 0.3 },
    { priceUsd: 3, share: 0.2 },
  ];
  const input = { positions: book, walls, nowUsd: 1.5, avgEntryUsd: 3.1 };

  it('puts the numbers together for a target', () => {
    const w = whatIf({ ...input, you: { balance: 10, basisUsd: 2 } }, 3);
    expect(w.move).toBeCloseTo(1);
    expect(w.underwaterNowPct).toBe(90);
    expect(w.underwaterPct).toBe(60);
    expect(w.vsAvgEntry).toBeCloseTo(3 / 3.1 - 1);
    expect(w.walls.crossed).toHaveLength(2);
    expect(w.you?.unrealizedUsd).toBe(10);
  });

  it('reads as plain lines', () => {
    const lines = whatIfLines(whatIf(input, 3), 'ABC');
    expect(lines[0]).toBe('At $3, ABC would be +100% from here.');
    expect(lines[1]).toBe('60% of the priced supply would be underwater, down from 90% today.');
    expect(lines[2]).toBe("That's −3% against the holders' avg entry.");
    expect(lines[3]).toBe("On the way it crosses 2 breakeven walls, where 50% of today's underwater supply gets its money back.");
  });

  it('points at the next wall when a small move crosses none', () => {
    const lines = whatIfLines(whatIf(input, 1.8), 'ABC');
    expect(lines.at(-1)).toBe('No breakeven wall before it; the next one is at $2.');
  });

  it('says when the target is the avg entry', () => {
    expect(whatIfLines(whatIf(input, 3.1), 'ABC')).toContain("That's right at the holders' avg entry: the average holder breaks even.");
  });
});

describe('whatIfJumps', () => {
  it('offers the next wall, the avg entry and your breakeven, nearest first', () => {
    const jumps = whatIfJumps(
      1,
      3,
      [
        { priceUsd: 0.5, share: 0.1 },
        { priceUsd: 4, share: 0.2 },
        { priceUsd: 1.5, share: 0.3 },
      ],
      1.2,
    );
    expect(jumps.map((j) => [j.key, j.priceUsd])).toEqual([
      ['you', 1.2],
      ['wall', 1.5],
      ['avg', 3],
    ]);
  });

  it('leaves out what it does not know', () => {
    expect(whatIfJumps(1, null, [], null)).toEqual([]);
  });
});

describe('whatIfLines on the way down', () => {
  it('says more holders would be underwater, and names no walls', () => {
    const input = { positions: book, walls: [{ priceUsd: 2, share: 0.3 }], nowUsd: 1.5, avgEntryUsd: 3.1 };
    const lines = whatIfLines(whatIf(input, 0.75), 'ABC');
    expect(lines[0]).toBe('At $0.750, ABC would be −50% from here.');
    expect(lines[1]).toBe('100% of the priced supply would be underwater, up from 90% today.');
    expect(lines.some((l) => l.includes('wall'))).toBe(false);
  });
});
