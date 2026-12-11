import { describe, expect, it } from 'vitest';
import { Reads } from './reads.ts';

describe('Reads', () => {
  it('reuses a read until it is five minutes old', async () => {
    let clock = 0;
    let loads = 0;
    const reads = new Reads<number>(() => clock);
    const load = async () => ++loads;
    expect(await reads.get('a', load)).toBe(1);
    clock = 4 * 60_000;
    expect(await reads.get('a', load)).toBe(1);
    clock = 5 * 60_000;
    expect(await reads.get('a', load)).toBe(2);
  });

  it('shares one request between callers asking at once', async () => {
    let loads = 0;
    let release!: (v: number) => void;
    const reads = new Reads<number>();
    const load = () => (loads++, new Promise<number>((r) => (release = r)));
    const a = reads.get('a', load);
    const b = reads.get('a', load);
    release(7);
    expect(await Promise.all([a, b])).toEqual([7, 7]);
    expect(loads).toBe(1);
  });

  it('forgets failures so the next ask tries again', async () => {
    const reads = new Reads<number>();
    await expect(reads.get('a', () => Promise.reject(new Error('429')))).rejects.toThrow('429');
    expect(await reads.get('a', async () => 3)).toBe(3);
  });

  it('keeps at most the newest reads', async () => {
    const reads = new Reads<string>(Date.now, 60_000, 2);
    for (const k of ['a', 'b', 'c']) await reads.get(k, async () => k);
    expect(reads.peek('a')).toBeNull();
    expect(reads.peek('c')).toBe('c');
  });
});
