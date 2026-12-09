import { describe, expect, it } from 'vitest';
import { identicon } from './identicon.ts';

const A = 'GThUX1Atko4tqhN2NaiTazWSeFWMuiUvfFnyJyUghFMJ';
const B = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

describe('identicon', () => {
  it('is the same for the same address', () => {
    expect(identicon(A)).toEqual(identicon(A));
  });

  it('differs between addresses', () => {
    expect(identicon(A)).not.toEqual(identicon(B));
  });

  it('is a mirrored 5×5 grid with a hue in range', () => {
    const { hue, cells } = identicon(A);
    expect(hue).toBeGreaterThanOrEqual(0);
    expect(hue).toBeLessThan(360);
    expect(cells).toHaveLength(5);
    for (const row of cells) {
      expect(row).toHaveLength(5);
      expect(row[0]).toBe(row[4]);
      expect(row[1]).toBe(row[3]);
    }
  });

  it('never comes out empty', () => {
    for (let i = 0; i < 200; i++) {
      expect(identicon(`addr-${i}`).cells.flat().some(Boolean)).toBe(true);
    }
  });
});
