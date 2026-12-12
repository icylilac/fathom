import { describe, expect, it } from 'vitest';
import { createRecentStore, MAX_RECENT, parseRecent, RECENT_KEY } from './recent.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const JUP = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe('recent tokens', () => {
  it('keeps the newest first and moves a revisit to the front', () => {
    const s = createRecentStore(memory());
    s.note({ mint: BONK, symbol: 'Bonk', name: 'Bonk', image: null }, 1);
    s.note({ mint: JUP, symbol: 'JUP', name: 'Jupiter', image: null }, 2);
    s.note({ mint: BONK, symbol: '', name: '', image: null }, 3);
    expect(s.list().map((r) => [r.mint, r.symbol, r.at])).toEqual([
      [BONK, 'Bonk', 3],
      [JUP, 'JUP', 2],
    ]);
  });

  it('caps the list and survives a reload from storage', () => {
    const store = memory();
    const s = createRecentStore(store);
    // Valid base58 addresses that differ in the last character.
    const mints = Array.from({ length: MAX_RECENT + 3 }, (_, i) => `${BONK.slice(0, -2)}${'ABCDEFGHJKLMN'[i]}${'2'}`);
    mints.forEach((mint, i) => s.note({ mint, symbol: `T${i}`, name: '', image: null }, i));
    expect(s.list()).toHaveLength(MAX_RECENT);
    expect(createRecentStore(store).list()[0]!.symbol).toBe(`T${MAX_RECENT + 2}`);
  });

  it('removes one, clears all, and tells listeners', () => {
    const s = createRecentStore(memory());
    let calls = 0;
    s.subscribe(() => calls++);
    s.note({ mint: BONK, symbol: 'Bonk', name: '', image: null });
    s.note({ mint: JUP, symbol: 'JUP', name: '', image: null });
    s.remove(BONK);
    expect(s.list().map((r) => r.mint)).toEqual([JUP]);
    s.clear();
    expect(s.list()).toEqual([]);
    expect(calls).toBe(4);
  });

  it('ignores bad addresses and junk in storage', () => {
    const store = memory();
    store.m.set(RECENT_KEY, JSON.stringify([{ mint: 'nope' }, { mint: BONK, symbol: 5 }, { mint: BONK }, null]));
    expect(parseRecent(store.m.get(RECENT_KEY)!)).toEqual([{ mint: BONK, symbol: '', name: '', image: null, at: 0 }]);
    expect(parseRecent('{not json')).toEqual([]);
    const s = createRecentStore(null);
    s.note({ mint: 'nope', symbol: '', name: '', image: null });
    expect(s.list()).toEqual([]);
  });
});
