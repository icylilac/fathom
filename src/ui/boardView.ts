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
