/**
 * Solana addresses are 32 bytes written in base58. The regex alone lets through strings that
 * decode to the wrong length, so a pasted address is checked by decoding it.
 */

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const INDEX = new Map([...ALPHABET].map((c, i) => [c, i]));

/** Decodes base58 to bytes, or null if a character is outside the alphabet. */
export function decodeBase58(s: string): Uint8Array | null {
  const bytes: number[] = [];
  for (const ch of s) {
    let carry = INDEX.get(ch);
    if (carry === undefined) return null;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i]! * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  // Each leading "1" is a leading zero byte.
  for (const ch of s) {
    if (ch !== '1') break;
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

/** True for a base58 string that decodes to exactly 32 bytes: a wallet, token account or mint. */
export function isAddress(s: string): boolean {
  const t = s.trim();
  if (t.length < 32 || t.length > 44) return false;
  return decodeBase58(t)?.length === 32;
}

/** "4GQe…zVqS", for labels where the full address doesn't fit. */
export function shortAddress(s: string, keep = 4): string {
  return s.length > keep * 2 + 1 ? `${s.slice(0, keep)}…${s.slice(-keep)}` : s;
}
