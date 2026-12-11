import { describe, expect, it } from 'vitest';
import type { Analysis } from '../../src/analysis/load.ts';
import { fathomUrl, readout, readoutLines, type Readout } from './readout.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

function analysis(
  over: Partial<{ gap: number | null; avg: number | null; walls: { priceUsd: number; distance: number; share: number }[]; confidence: string }> = {},
) {
  return {
    token: { address: BONK, symbol: 'BONK', name: 'Bonk', priceUsd: 0.00002 },
    waterline: { priceUsd: 'avg' in over ? over.avg : 0.000025, gap: 'gap' in over ? over.gap : -0.2, underwaterPct: 64.2 },
    walls: over.walls ?? [
      { priceUsd: 0.000015, distance: -0.25, share: 0.3 },
      { priceUsd: 0.000031, distance: 0.55, share: 0.42 },
    ],
    confidence: over.confidence ?? 'good',
  } as unknown as Analysis;
}

describe('readout', () => {
  it('keeps the token, avg entry, gap and the nearest wall above the price', () => {
    expect(readout(analysis(), 1_000)).toEqual({
      mint: BONK,
      symbol: 'BONK',
      name: 'Bonk',
      priceUsd: 0.00002,
      avgEntryUsd: 0.000025,
      gap: -0.2,
      underwaterPct: 64.2,
      wall: { priceUsd: 0.000031, distance: 0.55, share: 0.42 },
      confidence: 'good',
      at: 1_000,
    });
  });

  it('has no wall when none sits above the price', () => {
    expect(readout(analysis({ walls: [{ priceUsd: 0.00001, distance: -0.5, share: 1 }] }), 0).wall).toBeNull();
  });
});

describe('readoutLines', () => {
  const r = (over = {}): Readout => ({ ...readout(analysis(), 0), ...over });

  it('says avg entry, the gap, how much is underwater and the next wall', () => {
    expect(readoutLines(r())).toEqual({
      headline: '$BONK',
      lines: [
        'Avg entry $0.0000250 · price $0.0000200',
        '−20% vs avg entry · 64% of priced supply underwater',
        'Next breakeven wall $0.0000310 (+55%), 42% of the underwater supply',
      ],
    });
  });

  it('shows a wall just above the price to the hundredth of a percent', () => {
    const wall = { priceUsd: 0.0000201, distance: 0.004, share: 0.8 };
    expect(readoutLines(r({ wall })).lines[2]).toBe('Next breakeven wall $0.0000201 (+0.40%), 80% of the underwater supply');
  });

  it('says "at avg entry" for a price within half a percent', () => {
    expect(readoutLines(r({ gap: 0.004 })).lines[1]).toMatch(/^at avg entry/);
  });

  it('owns up when there is no avg entry or coverage is thin', () => {
    expect(readoutLines(r({ avgEntryUsd: null, wall: null, confidence: 'low' })).lines).toEqual([
      'Not enough priced holders to place an avg entry yet',
      'Low coverage: few holders have a known entry',
    ]);
    expect(readoutLines(r({ confidence: 'partial' })).lines.at(-1)).toBe('Partial coverage: read as a rough guide');
  });

  it('never says waterline, only avg entry', () => {
    expect(JSON.stringify(readoutLines(r()))).not.toMatch(/waterline/i);
  });
});

describe('fathomUrl', () => {
  it('opens the token view on the site', () => {
    expect(fathomUrl(BONK)).toBe(`https://fathomsolana.xyz/?mint=${BONK}&view=waterline`);
  });
});
