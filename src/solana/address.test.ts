import { describe, expect, it } from 'vitest';
import { decodeBase58, encodeBase58, isAddress, shortAddress } from './address.ts';

describe('decodeBase58', () => {
  it('decodes known values', () => {
    expect(decodeBase58('')).toEqual(new Uint8Array([]));
    expect(decodeBase58('1')).toEqual(new Uint8Array([0]));
    expect(decodeBase58('2')).toEqual(new Uint8Array([1]));
    expect(decodeBase58('5R')).toEqual(new Uint8Array([1, 0]));
    expect(decodeBase58('11')).toEqual(new Uint8Array([0, 0]));
  });

  it('rejects characters outside the alphabet', () => {
    expect(decodeBase58('0OIl')).toBeNull();
  });
});

describe('encodeBase58', () => {
  it('encodes known values', () => {
    expect(encodeBase58(new Uint8Array([]))).toBe('');
    expect(encodeBase58(new Uint8Array([0]))).toBe('1');
    expect(encodeBase58(new Uint8Array([1]))).toBe('2');
    expect(encodeBase58(new Uint8Array([1, 0]))).toBe('5R');
    expect(encodeBase58(new Uint8Array([0, 0]))).toBe('11');
  });

  it('round-trips addresses and 64-byte signatures', () => {
    for (const a of ['Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk', 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', '11111111111111111111111111111111']) {
      expect(encodeBase58(decodeBase58(a)!)).toBe(a);
    }
    const sig = new Uint8Array(64).map((_, i) => (i * 37 + 11) & 0xff);
    expect(decodeBase58(encodeBase58(sig))).toEqual(sig);
  });
});

describe('isAddress', () => {
  it('accepts wallets, mints and the system program', () => {
    for (const a of [
      'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB',
      'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk',
      'So11111111111111111111111111111111111111112',
      '11111111111111111111111111111111',
    ]) {
      expect(isAddress(a), a).toBe(true);
    }
  });

  it('tolerates surrounding whitespace from a paste', () => {
    expect(isAddress('  DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB\n')).toBe(true);
  });

  it('rejects the wrong length, bad characters and signatures', () => {
    for (const a of [
      '',
      'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3',
      'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyBB',
      'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZc0B',
      '0x1234567890abcdef1234567890abcdef12345678',
      '49AA6SLEJBk9DUWBx8r7wFgmNAMtczR2niwE5LTjU88hTQtksBd9kdGaT43QP8jG5v5f7zGLi3LJaLpFBM22gdKP',
    ]) {
      expect(isAddress(a), a).toBe(false);
    }
  });
});

describe('shortAddress', () => {
  it('keeps both ends', () => {
    expect(shortAddress('DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB')).toBe('DHGa…ZcyB');
    expect(shortAddress('abc')).toBe('abc');
  });
});
