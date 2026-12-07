/**
 * Builds the one transaction Fathom ever asks a wallet to sign: a single SPL Memo instruction
 * carrying a snapshot, paid for by the wallet. It is a legacy transaction laid out by hand, so
 * the app needs no Solana SDK:
 *
 *   signatures:  compact-u16 count, then 64 zero bytes per signer for the wallet to fill in
 *   message:     header [signers, read-only signers, read-only non-signers]
 *                compact-u16 key count, then 32-byte keys: the fee payer, then the Memo program
 *                32-byte recent blockhash
 *                compact-u16 instruction count, then one instruction:
 *                  program index (1), compact-u16 account count (0), compact-u16 data length, data
 *
 * The memo names no accounts, so it moves nothing and touches no token account. The only
 * signer is the fee payer, which is also how a reader knows who wrote it.
 */
import { decodeBase58 } from './address.ts';

/** SPL Memo v2. Its log line and the parsed instruction both carry the text. */
export const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
/** The first Memo program, still accepted when reading. */
export const MEMO_V1_PROGRAM = 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo';
/**
 * The Memo program spends about 350 compute units per byte checking the text is UTF-8: measured
 * on mainnet at 66k for 183 bytes, 142k for 400 and 198k for 560, against a default budget of
 * 200k. 400 bytes leaves headroom without asking the wallet for a bigger budget, and is far
 * under the 1232-byte packet limit. A snapshot is under 300.
 */
export const MAX_MEMO_BYTES = 400;

/** Solana's variable-length integer: 7 bits a byte, low bits first. */
export function compactU16(n: number): number[] {
  if (!Number.isInteger(n) || n < 0 || n > 0xffff) throw new RangeError(`compact-u16 out of range: ${n}`);
  const out: number[] = [];
  let rest = n;
  for (;;) {
    const byte = rest & 0x7f;
    rest >>= 7;
    if (rest === 0) {
      out.push(byte);
      return out;
    }
    out.push(byte | 0x80);
  }
}

function key(address: string, what: string): Uint8Array {
  const bytes = decodeBase58(address);
  if (bytes?.length !== 32) throw new Error(`${what} is not a 32-byte address`);
  return bytes;
}

/** The message bytes: what the wallet signs. */
export function memoMessage(payer: string, memo: string, blockhash: string): Uint8Array {
  const data = new TextEncoder().encode(memo);
  if (data.length === 0) throw new Error('Memo is empty');
  if (data.length > MAX_MEMO_BYTES) throw new Error(`Memo is ${data.length} bytes; the limit is ${MAX_MEMO_BYTES}`);
  const parts: (number[] | Uint8Array)[] = [
    [1, 0, 1],
    compactU16(2),
    key(payer, 'Fee payer'),
    key(MEMO_PROGRAM, 'Memo program'),
    key(blockhash, 'Blockhash'),
    compactU16(1),
    [1],
    compactU16(0),
    compactU16(data.length),
    data,
  ];
  return concat(parts);
}

/** The whole unsigned transaction, with an empty slot for the payer's signature. */
export function memoTransaction(payer: string, memo: string, blockhash: string): Uint8Array {
  return concat([compactU16(1), new Uint8Array(64), memoMessage(payer, memo, blockhash)]);
}

function concat(parts: readonly (number[] | Uint8Array)[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
