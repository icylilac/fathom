import { describe, expect, it } from 'vitest';
import { createWatchStore, MAX_WATCHED, parseWatchlist, WATCH_KEY } from './store.ts';

const USELESS = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

const token = (mint: string, priceUsd: number | null = 1) => ({ mint, symbol: 'T', name: 'Token', image: null, priceUsd });

describe('watch store', () => {
  it('adds newest first, remembers the price, and saves to storage', () => {
    const s = memory();
    const w = createWatchStore(s);
    w.add(token(USELESS, 0.08), 1000);
    w.add(token(BONK, 0.00002), 2000);
    expect(w.list().map((x) => x.mint)).toEqual([BONK, USELESS]);
    expect(w.list()[1]).toMatchObject({ addedAt: 1000, addedPriceUsd: 0.08, last: null });
    expect(JSON.parse(s.data.get(WATCH_KEY)!)).toHaveLength(2);
  });

  it('loads what an earlier page saved', () => {
    const s = memory();
    createWatchStore(s).add(token(USELESS));
    expect(createWatchStore(s).has(USELESS)).toBe(true);
  });

  it('toggles, removes, and ignores duplicates and bad addresses', () => {
    const w = createWatchStore(memory());
    expect(w.toggle(token(USELESS))).toBe(true);
    w.add(token(USELESS));
    w.add(token('not-a-mint'));
    expect(w.list()).toHaveLength(1);
    expect(w.toggle(token(USELESS))).toBe(false);
    expect(w.list()).toHaveLength(0);
  });

  it('notes the last full read of a watched token only', () => {
    const w = createWatchStore(memory());
    w.add(token(USELESS));
    const last = { at: 5, avgEntryUsd: 0.1, nextWallUsd: 0.12, underwaterPct: 53 };
    w.noteRead(USELESS, last);
    w.noteRead(BONK, last);
    expect(w.list()[0]!.last).toEqual(last);
    expect(w.has(BONK)).toBe(false);
  });

  it('tells subscribers about every change, and reloads from storage', () => {
    const s = memory();
    const w = createWatchStore(s);
    let calls = 0;
    w.subscribe(() => calls++);
    w.add(token(USELESS));
    createWatchStore(s).add(token(BONK));
    w.reload();
    expect(calls).toBe(2);
    expect(w.list()).toHaveLength(2);
  });

  it('keeps at most the cap, dropping the oldest', () => {
    const w = createWatchStore(memory());
    const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    const mints = Array.from({ length: MAX_WATCHED + 2 }, (_, i) => `${'1'.repeat(30)}${B58[Math.floor(i / B58.length) + 1]}${B58[i % B58.length]}`);
    mints.forEach((m, i) => w.add(token(m), i));
    expect(w.list()).toHaveLength(MAX_WATCHED);
    expect(w.has(mints[0]!)).toBe(false);
  });

  it('works without storage, and survives storage that throws', () => {
    const w = createWatchStore(null);
    w.add(token(USELESS));
    expect(w.list()).toHaveLength(1);
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    const b = createWatchStore(broken);
    b.add(token(USELESS));
    expect(b.list()).toHaveLength(1);
  });
});

describe('parseWatchlist', () => {
  it('keeps well-formed entries and drops the rest', () => {
    const raw = JSON.stringify([{ mint: USELESS, symbol: 'U', addedAt: 1, last: { at: 2, avgEntryUsd: 'x' } }, { mint: 'bad' }, { mint: USELESS }, null]);
    const list = parseWatchlist(raw);
    expect(list).toHaveLength(1);
    expect(list[0]!.last).toEqual({ at: 2, avgEntryUsd: null, nextWallUsd: null, underwaterPct: null });
  });

  it('is empty for nothing, bad JSON or the wrong shape', () => {
    expect(parseWatchlist(null)).toEqual([]);
    expect(parseWatchlist('{')).toEqual([]);
    expect(parseWatchlist('{"a":1}')).toEqual([]);
  });
});
