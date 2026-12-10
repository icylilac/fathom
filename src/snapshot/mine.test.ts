import { describe, expect, it } from 'vitest';
import { findSnapshots, memoTexts } from './mine.ts';
import { encodeSnapshot, type Snapshot } from './payload.ts';

const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const OTHER = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const snap = (mint: string, takenAt: number): Snapshot => ({
  mint,
  symbol: 'U',
  takenAt,
  priceUsd: 0.08,
  waterlineUsd: 0.1,
  underwaterPct: 53,
  underwaterSupplyPct: 4,
  knownPct: 7,
  confidence: 'low',
  walls: [],
  you: null,
});
const withLen = (m: string) => `[${m.length}] ${m}`;

describe('memoTexts', () => {
  it('drops the length prefix and splits joined memos', () => {
    expect(memoTexts('[5] hello')).toEqual(['hello']);
    expect(memoTexts('[3] abc; [8] fathom/1')).toEqual(['abc', 'fathom/1']);
  });
});

describe('findSnapshots', () => {
  it("keeps this token's successful snapshots, newest first", () => {
    const result = [
      { signature: 's1', slot: 1, blockTime: 100, err: null, memo: withLen(encodeSnapshot(snap(MINT, 99))) },
      { signature: 's2', slot: 2, blockTime: 200, err: null, memo: withLen(encodeSnapshot(snap(MINT, 199))) },
      { signature: 's3', slot: 3, blockTime: 300, err: null, memo: withLen(encodeSnapshot(snap(OTHER, 299))) },
      { signature: 's4', slot: 4, blockTime: 400, err: { InstructionError: [] }, memo: withLen(encodeSnapshot(snap(MINT, 399))) },
      { signature: 's5', slot: 5, blockTime: 500, err: null, memo: null },
      { signature: 's6', slot: 6, blockTime: 600, err: null, memo: '[9] gm frens' },
    ];
    const found = findSnapshots(result, MINT);
    expect(found.map((f) => f.signature)).toEqual(['s2', 's1']);
    expect(found[0]!.snapshot.takenAt).toBe(199);
  });

  it('is empty for anything that is not a list', () => {
    expect(findSnapshots(null, MINT)).toEqual([]);
  });
});
