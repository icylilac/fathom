import { describe, expect, it } from 'vitest';
import { boardChanges, loadRead, storeRead, type SavedRead, type SavedRow } from './changes.ts';

const row = (mint: string, place: number, o: Partial<SavedRow> = {}): SavedRow => ({
  mint,
  symbol: mint.toUpperCase(),
  place,
  underwaterPct: 50,
  priceUsd: 1,
  wallUsd: null,
  ...o,
});
const read = (rows: SavedRow[], at = 1): SavedRead => ({ at, rows });

describe('boardChanges', () => {
  it('has nothing to say the first time', () => {
    expect(boardChanges(null, read([row('a', 1)]))).toEqual([]);
  });

  it('notes new and dropped tokens', () => {
    const c = boardChanges(read([row('a', 1), row('b', 2)]), read([row('a', 1), row('c', 2)]));
    expect(c.map((x) => x.text)).toEqual(['C is new on the board, at #2', 'B dropped off the board']);
  });

  it('notes big moves in the ranking, not small ones', () => {
    const prev = read([row('a', 1), row('b', 2), row('c', 3), row('d', 4), row('e', 5)]);
    const now = read([row('e', 1), row('b', 2), row('c', 3), row('a', 4), row('d', 5)]);
    expect(boardChanges(prev, now).map((x) => x.text)).toEqual(['E climbed 4 places to #1', 'A fell 3 places to #4']);
  });

  it('notes swings in the underwater share and walls reached', () => {
    const prev = read([row('a', 1, { underwaterPct: 60, priceUsd: 1, wallUsd: 1.2 })]);
    const now = read([row('a', 1, { underwaterPct: 48, priceUsd: 1.25 })]);
    expect(boardChanges(prev, now).map((x) => x.kind)).toEqual(['wall', 'underwater']);
    expect(boardChanges(prev, now)[1]!.text).toBe('A: 48% underwater, down 12 points');
  });
});

describe('saved reads', () => {
  it('round-trips through storage, per window, and survives junk', () => {
    const data = new Map<string, string>();
    const s = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    storeRead(s, '6h', read([row('a', 1)], 5));
    expect(loadRead(s, '6h')?.at).toBe(5);
    expect(loadRead(s, '1h')).toBeNull();
    data.set('fathom.board.1h', '{nope');
    expect(loadRead(s, '1h')).toBeNull();
  });
});
