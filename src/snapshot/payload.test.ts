import { describe, expect, it } from 'vitest';
import { MAX_MEMO_BYTES } from '../solana/memo.ts';
import { cleanSymbol, decodeSnapshot, encodeSnapshot, num, type Snapshot } from './payload.ts';

const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';

const snap: Snapshot = {
  mint: MINT,
  symbol: 'USELESS',
  takenAt: 1765011234,
  priceUsd: 0.23124,
  waterlineUsd: 0.310449,
  underwaterPct: 62.43,
  underwaterSupplyPct: 40.1,
  knownPct: 71.2,
  confidence: 'good',
  walls: [
    { priceUsd: 0.4, sharePct: 41.23 },
    { priceUsd: 0.52, sharePct: 18.5 },
  ],
  you: { avgBuyUsd: 0.19751, balance: 12500 },
};

describe('num', () => {
  it('keeps four significant digits and drops trailing zeros', () => {
    expect(num(0.2312)).toBe('0.2312');
    expect(num(0.23124)).toBe('0.2312');
    expect(num(41.2)).toBe('41.2');
    expect(num(12500)).toBe('12500');
    expect(num(123456789)).toBe('123500000');
    expect(num(0.00000012345)).toBe('1.235e-7');
    expect(num(0)).toBe('0');
  });

  it('writes a dash for missing numbers', () => {
    expect(num(null)).toBe('-');
    expect(num(Number.NaN)).toBe('-');
    expect(num(Number.POSITIVE_INFINITY)).toBe('-');
  });
});

describe('cleanSymbol', () => {
  it('keeps letters and digits only', () => {
    expect(cleanSymbol('USELESS')).toBe('USELESS');
    expect(cleanSymbol('$WIF hat')).toBe('WIFhat');
    expect(cleanSymbol('a=b c')).toBe('abc');
    expect(cleanSymbol('Pokémon')).toBe('Pokemon');
    expect(cleanSymbol('🐶')).toBe('TOKEN');
    expect(cleanSymbol('ABCDEFGHIJKLMNOP')).toBe('ABCDEFGHIJKL');
  });
});

describe('encodeSnapshot', () => {
  it('writes one readable line', () => {
    expect(encodeSnapshot(snap)).toBe(
      `fathom/1 mint=${MINT} sym=USELESS t=1765011234 px=0.2312 wl=0.3104 uw=62.43 uws=40.1 kn=71.2 cf=good walls=0.4:41.23,0.52:18.5 you=0.1975:12500`,
    );
  });

  it('leaves out walls and you when there are none', () => {
    const memo = encodeSnapshot({ ...snap, walls: [], you: null, waterlineUsd: null });
    expect(memo).toContain('wl=-');
    expect(memo).not.toContain('walls=');
    expect(memo).not.toContain('you=');
  });

  it('keeps at most three walls', () => {
    const walls = [1, 2, 3, 4, 5].map((p) => ({ priceUsd: p, sharePct: 10 }));
    expect(encodeSnapshot({ ...snap, walls })).toContain('walls=1:10,2:10,3:10 ');
  });

  it('fits in a memo even with every field at its longest', () => {
    const tiny = 0.000000012345678;
    const memo = encodeSnapshot({
      ...snap,
      symbol: 'ABCDEFGHIJKLMNOP',
      priceUsd: tiny,
      waterlineUsd: tiny,
      underwaterPct: 99.99,
      underwaterSupplyPct: 99.99,
      knownPct: 99.99,
      confidence: 'partial',
      walls: [1, 2, 3].map(() => ({ priceUsd: tiny, sharePct: 33.33 })),
      you: { avgBuyUsd: tiny, balance: 123456789012 },
    });
    expect(new TextEncoder().encode(memo).length).toBeLessThan(Math.min(300, MAX_MEMO_BYTES));
  });
});

describe('decodeSnapshot', () => {
  it('reads back what it wrote, at memo precision', () => {
    const d = decodeSnapshot(encodeSnapshot(snap));
    expect(d).toEqual({
      ok: true,
      snapshot: { ...snap, priceUsd: 0.2312, waterlineUsd: 0.3104, you: { avgBuyUsd: 0.1975, balance: 12500 } },
    });
  });

  it('reads missing numbers as null', () => {
    const d = decodeSnapshot(encodeSnapshot({ ...snap, waterlineUsd: null, you: { avgBuyUsd: null, balance: 5 } }));
    expect(d.ok && d.snapshot.waterlineUsd).toBeNull();
    expect(d.ok && d.snapshot.you).toEqual({ avgBuyUsd: null, balance: 5 });
  });

  it('ignores keys it does not know and keeps the first of a repeated key', () => {
    const d = decodeSnapshot(`fathom/1 mint=${MINT} t=1 cf=low px=2 px=3 future=yes`);
    expect(d.ok && d.snapshot.priceUsd).toBe(2);
    expect(d.ok && d.snapshot.symbol).toBe('TOKEN');
  });

  it('skips malformed walls rather than failing', () => {
    const d = decodeSnapshot(`fathom/1 mint=${MINT} t=1 cf=low walls=1:2,x:3,4,5:6`);
    expect(d.ok && d.snapshot.walls).toEqual([
      { priceUsd: 1, sharePct: 2 },
      { priceUsd: 5, sharePct: 6 },
    ]);
  });

  it('refuses memos that are not Fathom snapshots', () => {
    expect(decodeSnapshot('gm')).toEqual({ ok: false, reason: 'Not a Fathom snapshot' });
    expect(decodeSnapshot('')).toEqual({ ok: false, reason: 'Not a Fathom snapshot' });
    expect(decodeSnapshot('fathom/2 mint=x')).toEqual({ ok: false, reason: 'Snapshot version 2 is newer than this page' });
  });

  it('refuses snapshots missing the token, time or confidence', () => {
    expect(decodeSnapshot('fathom/1 t=1 cf=good').ok).toBe(false);
    expect(decodeSnapshot('fathom/1 mint=notanaddress t=1 cf=good').ok).toBe(false);
    expect(decodeSnapshot(`fathom/1 mint=${MINT} cf=good`).ok).toBe(false);
    expect(decodeSnapshot(`fathom/1 mint=${MINT} t=abc cf=good`).ok).toBe(false);
    expect(decodeSnapshot(`fathom/1 mint=${MINT} t=1 cf=great`).ok).toBe(false);
  });

  it('does not accept hex, Infinity or other loose number forms', () => {
    const d = decodeSnapshot(`fathom/1 mint=${MINT} t=1 cf=good px=0x10 wl=Infinity uw=1e400`);
    expect(d.ok && [d.snapshot.priceUsd, d.snapshot.waterlineUsd, d.snapshot.underwaterPct]).toEqual([null, null, null]);
  });
});
