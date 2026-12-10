import { describe, expect, it } from 'vitest';
import { ALERTS_KEY, checkRules, createAlertStore, makeRule, parseRules } from './store.ts';

const M = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const N = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe('makeRule', () => {
  it('points the rule from today’s price to its level', () => {
    expect(makeRule({ mint: M, symbol: 'U', kind: 'wall', levelUsd: 0.12, nowUsd: 0.08 }, 1, 'a').direction).toBe('up');
    expect(makeRule({ mint: M, symbol: 'U', kind: 'price', levelUsd: 0.05, nowUsd: 0.08 }, 1, 'b').direction).toBe('down');
  });
});

describe('checkRules', () => {
  it('fires each waiting rule whose token reached its level, once', () => {
    const rules = [
      makeRule({ mint: M, symbol: 'U', kind: 'wall', levelUsd: 0.1, nowUsd: 0.08 }, 1, 'a'),
      makeRule({ mint: N, symbol: 'B', kind: 'price', levelUsd: 0.00001, nowUsd: 0.00002 }, 1, 'b'),
    ];
    const first = checkRules(
      rules,
      new Map([
        [M, 0.11],
        [N, 0.000015],
      ]),
      9,
    );
    expect(first.fired.map((r) => r.id)).toEqual(['a']);
    expect(first.rules[0]).toMatchObject({ firedAt: 9, firedPriceUsd: 0.11 });
    expect(checkRules(first.rules, new Map([[M, 0.2]]), 10).fired).toEqual([]);
  });

  it('skips tokens with no price', () => {
    const rules = [makeRule({ mint: M, symbol: 'U', kind: 'wall', levelUsd: 0.1, nowUsd: 0.08 }, 1, 'a')];
    expect(checkRules(rules, new Map([[M, null]])).fired).toEqual([]);
    expect(checkRules(rules, new Map()).fired).toEqual([]);
  });
});

describe('alert store', () => {
  it('adds, saves, refuses duplicates and bad input, and removes', () => {
    const s = memory();
    const a = createAlertStore(s);
    expect(a.add({ mint: M, symbol: 'U', kind: 'wall', levelUsd: 0.1, nowUsd: 0.08 })).not.toBeNull();
    expect(a.add({ mint: M, symbol: 'U', kind: 'price', levelUsd: 0.1, nowUsd: 0.08 })).toBeNull();
    expect(a.add({ mint: 'bad', symbol: 'U', kind: 'price', levelUsd: 0.1, nowUsd: 0.08 })).toBeNull();
    expect(a.add({ mint: M, symbol: 'U', kind: 'price', levelUsd: 0, nowUsd: 0.08 })).toBeNull();
    expect(createAlertStore(s).list()).toHaveLength(1);
    a.remove(a.list()[0]!.id);
    expect(a.list()).toEqual([]);
  });

  it('checks, keeps fired rules until cleared, and tells subscribers', () => {
    const a = createAlertStore(memory());
    let calls = 0;
    a.subscribe(() => calls++);
    a.add({ mint: M, symbol: 'U', kind: 'wall', levelUsd: 0.1, nowUsd: 0.08 });
    expect(a.check(new Map([[M, 0.09]]))).toEqual([]);
    expect(a.check(new Map([[M, 0.1]]))).toHaveLength(1);
    expect(a.list()[0]!.firedAt).not.toBeNull();
    a.clearFired();
    expect(a.list()).toEqual([]);
    expect(calls).toBe(3);
  });
});

describe('parseRules', () => {
  it('keeps only well-formed rules', () => {
    const raw = JSON.stringify([
      { id: 'a', mint: M, kind: 'wall', levelUsd: 1, direction: 'up' },
      { id: 'b', mint: M, kind: 'moon', levelUsd: 1 },
      { id: 'c', mint: M, kind: 'price', levelUsd: -1 },
      { mint: M, kind: 'price', levelUsd: 1 },
    ]);
    expect(parseRules(raw).map((r) => r.id)).toEqual(['a']);
    expect(parseRules('nope')).toEqual([]);
    expect(ALERTS_KEY).toBe('fathom.alerts');
  });
});
