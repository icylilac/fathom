import { describe, expect, it } from 'vitest';
import { alertOptions, crossed, describeRule, directionTo } from './rules.ts';

const usd = (n: number) => `$${n}`;

describe('crossed', () => {
  it('fires once the price reaches the level going up', () => {
    const up = { levelUsd: 2, direction: 'up' as const };
    expect(crossed(up, 2.1)).toBe(true);
    expect(crossed(up, 2)).toBe(true);
    expect(crossed(up, 1.9)).toBe(false);
  });

  it('fires once the price reaches the level going down', () => {
    const down = { levelUsd: 1, direction: 'down' as const };
    expect(crossed(down, 0.9)).toBe(true);
    expect(crossed(down, 1.1)).toBe(false);
  });
});

describe('directionTo and describeRule', () => {
  it('points the rule at the level from where the price is now', () => {
    expect(directionTo(2, 1)).toBe('up');
    expect(directionTo(0.5, 1)).toBe('down');
  });

  it('words each kind of rule', () => {
    expect(describeRule({ symbol: 'U', kind: 'wall', levelUsd: 2, direction: 'up' }, usd)).toBe('U crosses the next wall at $2');
    expect(describeRule({ symbol: 'U', kind: 'avg-entry', levelUsd: 2, direction: 'up' }, usd)).toBe("U reclaims the holders' avg entry at $2");
    expect(describeRule({ symbol: 'U', kind: 'avg-entry', levelUsd: 2, direction: 'down' }, usd)).toBe("U loses the holders' avg entry at $2");
    expect(describeRule({ symbol: 'U', kind: 'breakeven', levelUsd: 2, direction: 'up' }, usd)).toBe('U hits your breakeven at $2');
    expect(describeRule({ symbol: 'U', kind: 'price', levelUsd: 0.5, direction: 'down' }, usd)).toBe('U falls to $0.5');
  });
});

describe('alertOptions', () => {
  it('offers the next wall, the avg entry and your breakeven', () => {
    expect(alertOptions(1, 1.5, 1.2, 2)).toEqual([
      { kind: 'wall', levelUsd: 1.2 },
      { kind: 'avg-entry', levelUsd: 1.5 },
      { kind: 'breakeven', levelUsd: 2 },
    ]);
  });

  it('skips a wall below the price and anything unknown', () => {
    expect(alertOptions(1, null, 0.9, null)).toEqual([]);
    expect(alertOptions(null, 1, 1, 1)).toEqual([]);
  });
});
