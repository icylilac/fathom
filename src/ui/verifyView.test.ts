import { describe, expect, it } from 'vitest';
import { checkLight, duration, memoParts, sinceLines, verifyChecks, type Found } from './verifyView.ts';

const found: Found = {
  status: 'found',
  memo: 'fathom/1 …',
  signer: 'J15hSf6ESpXbtiLxKxZowtd4pbZyJswJ65KdSqBv5Nci',
  blockTime: 1796612590,
  slot: 389211045,
  snapshot: {
    mint: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk',
    symbol: 'USELESS',
    takenAt: 1796612567,
    priceUsd: 0.08,
    waterlineUsd: 0.107,
    underwaterPct: 50,
    underwaterSupplyPct: 3.6,
    knownPct: 7,
    confidence: 'low',
    walls: [
      { priceUsd: 0.1, sharePct: 14 },
      { priceUsd: 0.13, sharePct: 22 },
    ],
    you: null,
  },
  timing: { kind: 'on-time', delaySec: 23 },
  price: { kind: 'match', lowUsd: 0.0797, highUsd: 0.0806 },
  since: {
    priceNowUsd: 0.12,
    change: 0.5,
    highUsd: 0.14,
    lowUsd: 0.07,
    touchedWaterline: true,
    walls: [
      { priceUsd: 0.1, sharePct: 14, reached: true },
      { priceUsd: 0.13, sharePct: 22, reached: true },
    ],
  },
  token: null,
};

describe('duration', () => {
  it('picks a readable unit', () => {
    expect(duration(1)).toBe('1 second');
    expect(duration(40)).toBe('40 seconds');
    expect(duration(720)).toBe('12 minutes');
    expect(duration(10800)).toBe('3 hours');
    expect(duration(5 * 86400)).toBe('5 days');
    expect(duration(-5)).toBe('0 seconds');
  });
});

describe('verifyChecks', () => {
  it('lists the chain, the signer, timing, price and the limit, in that order', () => {
    const rows = verifyChecks(found);
    expect(rows.map((r) => r.tone)).toEqual(['good', 'info', 'good', 'good', 'info']);
    expect(rows[0]!.body).toMatch(/^In slot 389,211,045, /);
    expect(rows[1]!.title).toBe('Signed by J15h…5Nci');
    expect(rows[2]!.body).toBe('23 seconds after the numbers were taken.');
    expect(rows[3]!.body).toMatch(/^\$0\.0800 in the memo; .* \$0\.0797 to \$0\.0806\.$/);
    expect(rows[4]!.title).toBe('What this can’t prove');
  });

  it('warns about a late write and flags a memo dated after its block', () => {
    expect(verifyChecks({ ...found, timing: { kind: 'late', delaySec: 7200 } })[2]).toMatchObject({
      tone: 'warn',
      body: expect.stringMatching(/^2 hours after/),
    });
    expect(verifyChecks({ ...found, timing: { kind: 'ahead', aheadSec: 3600 } })[2]!.tone).toBe('bad');
    expect(verifyChecks({ ...found, timing: { kind: 'unknown' } })[2]!.tone).toBe('info');
  });

  it('flags a price that does not match, with the direction', () => {
    const row = verifyChecks({ ...found, price: { kind: 'off', lowUsd: 0.0797, highUsd: 0.0806, off: 0.24 } })[3]!;
    expect(row.tone).toBe('bad');
    expect(row.body).toMatch(/\+24% above/);
    expect(verifyChecks({ ...found, price: { kind: 'unknown' } })[3]!.title).toBe('Price not checked');
  });
});

describe('sinceLines', () => {
  it('says where the price went and what it reached', () => {
    expect(sinceLines(found)).toEqual([
      'USELESS is $0.120 now, +50% since the snapshot.',
      'It has traded between $0.0700 and $0.140 since.',
      "The price has been back above the holders' avg entry ($0.107) since: holders at the average broke even.",
      '2 of 2 breakeven walls reached since.',
    ]);
  });

  it('says when the avg entry is still out of reach', () => {
    const v = { ...found, since: { ...found.since, touchedWaterline: false, walls: [{ priceUsd: 0.13, sharePct: 22, reached: false }] } };
    expect(sinceLines(v)).toContain("The price hasn't reached the holders' avg entry ($0.107) since: the average holder is still underwater.");
    expect(sinceLines(v)).toContain('0 of 1 breakeven wall reached since.');
  });

  it('says so when CoinGecko had nothing', () => {
    const v = { ...found, since: { priceNowUsd: null, change: null, highUsd: null, lowUsd: null, touchedWaterline: null, walls: [] } };
    expect(sinceLines(v)).toEqual(['CoinGecko could not be reached for prices since the snapshot.']);
  });
});

describe('memoParts', () => {
  it('splits the tag and the key=value pairs, keeping every character', () => {
    const memo = 'fathom/1 mint=Abc sym=U px=0.2 walls=0.4:41.2';
    const parts = memoParts(memo);
    expect(parts.map((p) => p.text).join('')).toBe(memo);
    expect(parts[0]).toEqual({ kind: 'tag', text: 'fathom/1' });
    expect(parts.filter((p) => p.kind === 'key').map((p) => p.text)).toEqual(['mint=', 'sym=', 'px=', 'walls=']);
    expect(parts.at(-1)).toEqual({ kind: 'value', text: '0.4:41.2' });
  });
});

describe('checkLight', () => {
  it('maps each tone to a light', () => {
    expect(['good', 'warn', 'bad', 'info'].map((t) => checkLight(t as 'good'))).toEqual(['green', 'amber', 'red', 'grey']);
  });
});
