/**
 * The line above the board: how many trending tokens have most of their priced supply
 * underwater, and how far below the line the typical one trades. Only rows Fathom can stand
 * behind (partial or good coverage) count, so a sliver of priced supply can't swing it.
 */
import type { BoardRow } from './row.ts';

export interface BoardSummary {
  /** Rows read so far. */
  read: number;
  /** Rows with partial or good coverage. */
  trusted: number;
  /** Trusted rows with more than half the priced supply underwater. */
  mostlyUnderwater: number;
  /** Median price-over-waterline gap of the trusted rows, or null without any. */
  medianGap: number | null;
  /** The trusted row with the largest underwater share. */
  deepest: BoardRow | null;
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function boardSummary(rows: readonly BoardRow[]): BoardSummary {
  const trusted = rows.filter((r) => r.confidence !== 'low');
  let deepest: BoardRow | null = null;
  for (const r of trusted) {
    if (r.underwaterPct !== null && (deepest === null || r.underwaterPct > deepest.underwaterPct!)) deepest = r;
  }
  return {
    read: rows.length,
    trusted: trusted.length,
    mostlyUnderwater: trusted.filter((r) => (r.underwaterPct ?? 0) > 50).length,
    medianGap: median(trusted.map((r) => r.gap).filter((g): g is number => g !== null)),
    deepest,
  };
}
