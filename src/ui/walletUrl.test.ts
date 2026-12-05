import { describe, expect, it } from 'vitest';
import { readWallet, withWallet } from './walletUrl.ts';

const W = 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB';
const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';

describe('readWallet', () => {
  it('reads a valid address and ignores anything else', () => {
    expect(readWallet(`?mint=${MINT}&view=waterline&wallet=${W}`)).toBe(W);
    expect(readWallet(`?mint=${MINT}&wallet=not-a-wallet`)).toBeNull();
    expect(readWallet(`?mint=${MINT}`)).toBeNull();
    expect(readWallet('')).toBeNull();
  });
});

describe('withWallet', () => {
  it('adds, replaces and removes the wallet, keeping the rest', () => {
    expect(withWallet(`?mint=${MINT}&view=waterline`, W)).toBe(`?mint=${MINT}&view=waterline&wallet=${W}`);
    expect(withWallet(`?mint=${MINT}&wallet=old`, W)).toBe(`?mint=${MINT}&wallet=${W}`);
    expect(withWallet(`?mint=${MINT}&wallet=${W}`, null)).toBe(`?mint=${MINT}`);
    expect(withWallet(`?wallet=${W}`, null)).toBe('');
  });
});
