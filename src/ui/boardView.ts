/** The board's words: the headline over the table and the small labels in it. Pure, so they're tested. */
import type { Confidence } from '../basis/coverage.ts';
import type { BoardSummary } from '../board/summary.ts';
import type { Duration } from '../board/trending.ts';
import { signedPct } from './format.ts';

const WINDOW: Record<Duration, string> = { '1h': 'the last hour', '6h': 'the last 6 hours', '24h': 'the last day' };

export function windowLabel(d: Duration): string {
  return WINDOW[d];
}

/** "7 of 17 trending tokens have most holders underwater", and a line on the typical one. */
export function headline(s: BoardSummary): { title: string; sub: string } | null {
  if (s.trusted === 0) return null;
  const n = s.mostlyUnderwater;
  const title =
    n === 0
      ? `None of ${s.trusted} trending tokens has most of its holders underwater`
      : `${n} of ${s.trusted} trending tokens ${n === 1 ? 'has' : 'have'} most of ${n === 1 ? 'its' : 'their'} holders underwater`;
  const gap = s.medianGap;
  const typical =
    gap === null
      ? ''
      : Math.abs(gap) < 0.005
        ? "The typical one trades right at its holders' avg entry."
        : `The typical one trades ${signedPct(gap)} against its holders' avg entry.`;
  const left = s.read - s.trusted;
  const thin = left > 0 ? ` ${left} more ${left === 1 ? 'has' : 'have'} too little priced supply to count.` : '';
  return { title, sub: `${typical}${thin}`.trim() };
}

export function coverageLabel(c: Confidence): string {
  return c === 'good' ? 'Good' : c === 'partial' ? 'Partial' : 'Thin';
}

/** How long the trending pool has existed: "3h", "2d", "5mo", "2y". */
export function poolAge(createdAt: number | null, now = Date.now()): string | null {
  if (createdAt === null || !(createdAt <= now)) return null;
  const h = (now - createdAt) / 3_600_000;
  if (h < 1) return '<1h';
  if (h < 48) return `${Math.floor(h)}h`;
  const d = h / 24;
  if (d < 60) return `${Math.floor(d)}d`;
  if (d < 365) return `${Math.floor(d / 30)}mo`;
  return `${Math.floor(d / 365)}y`;
}

/** Pool age buckets: brand new launches, this week's, or established tokens. */
export const AGES = ['any', '24h', '7d', 'older'] as const;
export type AgeFilter = (typeof AGES)[number];
export const AGE_LABELS: Record<AgeFilter, string> = { any: 'Any age', '24h': 'Under 24h', '7d': 'Under 7 days', older: 'Over 30 days' };

/** Market cap buckets, by CoinGecko's market cap or, when it has none, the FDV. */
export const CAPS = ['any', 'micro', 'small', 'mid', 'large'] as const;
export type CapFilter = (typeof CAPS)[number];
export const CAP_LABELS: Record<CapFilter, string> = { any: 'Any cap', micro: 'Under $1M', small: '$1M–$10M', mid: '$10M–$100M', large: 'Over $100M' };
const CAP_RANGE: Record<CapFilter, [number, number]> = {
  any: [0, Infinity],
  micro: [0, 1e6],
  small: [1e6, 1e7],
  mid: [1e7, 1e8],
  large: [1e8, Infinity],
};

/** "Near a wall": the next breakeven wall is within this rise of the price. */
export const NEAR_WALL = 0.2;

export interface BoardFilters {
  age: AgeFilter;
  cap: CapFilter;
  nearWall: boolean;
  goodOnly: boolean;
}

export const NO_FILTERS: BoardFilters = { age: 'any', cap: 'any', nearWall: false, goodOnly: false };

interface Filterable {
  token: { pool: { createdAt: number | null }; marketCapUsd: number | null; fdvUsd: number | null };
  wall: { distance: number } | null;
  confidence: Confidence;
}

export function passesFilters(row: Filterable, f: BoardFilters, now = Date.now()): boolean {
  if (f.goodOnly && row.confidence !== 'good') return false;
  if (f.nearWall && !(row.wall && row.wall.distance <= NEAR_WALL)) return false;
  if (f.age !== 'any') {
    const created = row.token.pool.createdAt;
    if (created === null) return false;
    const days = (now - created) / 86_400_000;
    if (f.age === '24h' && days > 1) return false;
    if (f.age === '7d' && days > 7) return false;
    if (f.age === 'older' && days < 30) return false;
  }
  if (f.cap !== 'any') {
    const cap = row.token.marketCapUsd ?? row.token.fdvUsd;
    const [lo, hi] = CAP_RANGE[f.cap];
    if (cap === null || cap < lo || cap >= hi) return false;
  }
  return true;
}

export function filtersActive(f: BoardFilters): number {
  return (f.age !== 'any' ? 1 : 0) + (f.cap !== 'any' ? 1 : 0) + (f.nearWall ? 1 : 0) + (f.goodOnly ? 1 : 0);
}
