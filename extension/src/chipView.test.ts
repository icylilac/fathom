import { describe, expect, it } from 'vitest';
import { chipView } from './chipView.ts';
import type { Readout } from './readout.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const r = (over: Partial<Readout> = {}): Readout => ({
  mint: BONK,
  symbol: 'BONK',
  name: 'Bonk',
  priceUsd: 0.00002,
  avgEntryUsd: 0.000025,
  gap: -0.2,
  underwaterPct: 64,
  wall: null,
  confidence: 'good',
  at: 0,
  ...over,
});

describe('chipView', () => {
  it('says it is reading while the worker works', () => {
    expect(chipView({ kind: 'loading' })).toMatchObject({ title: 'Fathom · reading holders…', busy: true, href: null });
  });

  it('folds a read into one line with the gap and its tone', () => {
    const v = chipView({ kind: 'done', response: { ok: true, readout: r() } });
    expect(v.title).toBe('Fathom · $BONK ▼ 20% vs avg entry');
    expect(v.tone).toBe('down');
    expect(v.href).toBe(`https://fathomsolana.xyz/?mint=${BONK}&view=waterline`);
    expect(v.lines[0]).toMatch(/^Avg entry/);
  });

  it('reads above avg entry as up, and close to it as at', () => {
    expect(chipView({ kind: 'done', response: { ok: true, readout: r({ gap: 0.35 }) } })).toMatchObject({
      title: 'Fathom · $BONK ▲ 35% vs avg entry',
      tone: 'up',
    });
    expect(chipView({ kind: 'done', response: { ok: true, readout: r({ gap: 0.001 }) } }).title).toBe('Fathom · $BONK at avg entry');
    expect(chipView({ kind: 'done', response: { ok: true, readout: r({ gap: null }) } }).title).toBe('Fathom · $BONK');
  });

  it('explains a failure without a link', () => {
    expect(chipView({ kind: 'done', response: { ok: false, error: 'x', status: 404 } })).toEqual({
      title: 'Fathom',
      lines: ['CoinGecko has no onchain data for this token yet'],
      tone: null,
      href: null,
      busy: false,
    });
  });
});
