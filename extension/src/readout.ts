/**
 * What the extension shows for a token: the board's quick read, cut to the few numbers that fit
 * a chip. Plain data, so the worker can send it to a page and keep it in storage.
 */
import type { Analysis } from '../../src/analysis/load.ts';
import type { Confidence } from '../../src/basis/coverage.ts';
import { finePct, pct, signedPct, usd } from '../../src/ui/format.ts';

export const FATHOM_ORIGIN = 'https://fathomsolana.xyz';

export interface Readout {
  mint: string;
  symbol: string;
  name: string;
  priceUsd: number | null;
  /** Supply-weighted average buy price of holders with a known entry. */
  avgEntryUsd: number | null;
  /** Price over avg entry, minus 1: −0.3 is 30% below it. */
  gap: number | null;
  /** Percent of the priced supply bought above the current price. */
  underwaterPct: number | null;
  /** The nearest breakeven wall above the price; `share` is its part of the underwater supply (0–1). */
  wall: { priceUsd: number; distance: number; share: number } | null;
  confidence: Confidence;
  /** When it was read, in ms. */
  at: number;
}

export function readout(a: Analysis, at: number): Readout {
  const near = a.walls.find((w) => w.distance > 0) ?? null;
  return {
    mint: a.token.address,
    symbol: a.token.symbol,
    name: a.token.name,
    priceUsd: a.token.priceUsd,
    avgEntryUsd: a.waterline.priceUsd,
    gap: a.waterline.gap,
    underwaterPct: a.waterline.underwaterPct,
    wall: near ? { priceUsd: near.priceUsd, distance: near.distance, share: near.share } : null,
    confidence: a.confidence,
    at,
  };
}

/** The token view on fathomsolana.xyz, so the chip and popup can open the full read. */
export function fathomUrl(mint: string): string {
  return `${FATHOM_ORIGIN}/?mint=${mint}&view=waterline`;
}

/** The chip's lines, in the app's own words: avg entry, where the price sits, the next wall. */
export function readoutLines(r: Readout): { headline: string; lines: string[] } {
  const lines: string[] = [];
  if (r.avgEntryUsd === null) {
    lines.push('Not enough priced holders to place an avg entry yet');
  } else {
    lines.push(`Avg entry ${usd(r.avgEntryUsd)} · price ${usd(r.priceUsd)}`);
    if (r.gap !== null) {
      const where = Math.abs(r.gap) < 0.005 ? 'at avg entry' : `${signedPct(r.gap)} vs avg entry`;
      lines.push(`${where} · ${pct(r.underwaterPct)} of priced supply underwater`);
    }
  }
  if (r.wall) lines.push(`Next breakeven wall ${usd(r.wall.priceUsd)} (${finePct(r.wall.distance)}), ${pct(r.wall.share * 100)} of the underwater supply`);
  if (r.confidence !== 'good')
    lines.push(r.confidence === 'partial' ? 'Partial coverage: read as a rough guide' : 'Low coverage: few holders have a known entry');
  return { headline: `$${r.symbol}`, lines };
}
