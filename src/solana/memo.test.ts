import { describe, expect, it } from 'vitest';
import { decodeBase58 } from './address.ts';
import { compactU16, MAX_MEMO_BYTES, MEMO_PROGRAM, memoMessage, memoTransaction } from './memo.ts';

const PAYER = 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB';
const BLOCKHASH = 'EkSnNWid2cvwEVnVx9aBqawnmiCNiDgp3gUdkDPTKN1N';

describe('compactU16', () => {
  it('matches the values in the Solana docs', () => {
    expect(compactU16(0)).toEqual([0]);
    expect(compactU16(0x7f)).toEqual([0x7f]);
    expect(compactU16(0x80)).toEqual([0x80, 0x01]);
    expect(compactU16(0x3fff)).toEqual([0xff, 0x7f]);
    expect(compactU16(0x4000)).toEqual([0x80, 0x80, 0x01]);
    expect(compactU16(0xffff)).toEqual([0xff, 0xff, 0x03]);
  });

  it('refuses values that do not fit', () => {
    expect(() => compactU16(-1)).toThrow(RangeError);
    expect(() => compactU16(0x10000)).toThrow(RangeError);
    expect(() => compactU16(1.5)).toThrow(RangeError);
  });
});

describe('memoMessage', () => {
  it('lays out one signer, the Memo program and one instruction with no accounts', () => {
    const msg = memoMessage(PAYER, 'hi', BLOCKHASH);
    expect([...msg.slice(0, 4)]).toEqual([1, 0, 1, 2]);
    expect(msg.slice(4, 36)).toEqual(decodeBase58(PAYER));
    expect(msg.slice(36, 68)).toEqual(decodeBase58(MEMO_PROGRAM));
    expect(msg.slice(68, 100)).toEqual(decodeBase58(BLOCKHASH));
    expect([...msg.slice(100)]).toEqual([1, 1, 0, 2, 0x68, 0x69]);
  });

  it('writes a two-byte length for memos of 128 bytes or more', () => {
    const msg = memoMessage(PAYER, 'x'.repeat(200), BLOCKHASH);
    expect([...msg.slice(100, 105)]).toEqual([1, 1, 0, 0xc8, 0x01]);
    expect(msg.length).toBe(105 + 200);
  });

  it('counts the memo in UTF-8 bytes', () => {
    const msg = memoMessage(PAYER, '≈', BLOCKHASH);
    expect([...msg.slice(103)]).toEqual([3, 0xe2, 0x89, 0x88]);
  });

  it('refuses empty and oversized memos and bad keys', () => {
    expect(() => memoMessage(PAYER, '', BLOCKHASH)).toThrow(/empty/);
    expect(() => memoMessage(PAYER, 'x'.repeat(MAX_MEMO_BYTES + 1), BLOCKHASH)).toThrow(/limit/);
    expect(() => memoMessage('nope', 'hi', BLOCKHASH)).toThrow(/Fee payer/);
    expect(() => memoMessage(PAYER, 'hi', 'abc')).toThrow(/Blockhash/);
  });
});

describe('memoTransaction', () => {
  it('puts one empty signature slot ahead of the message', () => {
    const tx = memoTransaction(PAYER, 'hi', BLOCKHASH);
    expect(tx[0]).toBe(1);
    expect(tx.slice(1, 65).every((b) => b === 0)).toBe(true);
    expect(tx.slice(65)).toEqual(memoMessage(PAYER, 'hi', BLOCKHASH));
  });

  it('stays under the 1232-byte packet limit at the largest memo', () => {
    expect(memoTransaction(PAYER, 'x'.repeat(MAX_MEMO_BYTES), BLOCKHASH).length).toBeLessThanOrEqual(1232);
  });
});
