/**
 * Ranking the board. The headline order is "most holders underwater first", but a token whose
 * waterline rests on a sliver of its supply shouldn't top the board on that sliver: by default,
 * rows with low coverage sink below the ones Fathom can stand behind, and keep their order there.
 */
import type { Confidence } from '../basis/coverage.ts';
import type { BoardRow } from './row.ts';

export const SORTS = ['underwater', 'gap', 'wall', 'trending'] as const;
export type SortKey = (typeof SORTS)[number];

export const SORT_LABELS: Record<SortKey, string> = {
  underwater: 'Most underwater',
  gap: 'Furthest below avg entry',
  wall: 'Nearest wall',
  trending: 'Trending rank',
};

export interface RankOptions {
  sort?: SortKey;
  /** Sink low-coverage rows below the rest. Default true. */
  trustFirst?: boolean;
  /** Drop low-coverage rows altogether. Default false. */
  hideLow?: boolean;
}

/** The value a row is sorted by, smaller first; null sorts last. */
function key(row: BoardRow, sort: SortKey): number | null {
  switch (sort) {
    case 'underwater':
      return row.underwaterPct === null ? null : -row.underwaterPct;
    case 'gap':
      return row.gap;
    case 'wall':
      return row.wall?.distance ?? null;
    case 'trending':
      return row.token.rank;
  }
}

const TRUST: Record<Confidence, number> = { good: 0, partial: 0, low: 1 };

export function rankRows(rows: readonly BoardRow[], opts: RankOptions = {}): BoardRow[] {
  const { sort = 'underwater', trustFirst = true, hideLow = false } = opts;
  const list = hideLow ? rows.filter((r) => r.confidence !== 'low') : [...rows];
  return list.sort((a, b) => {
    if (trustFirst && sort !== 'trending') {
      const t = TRUST[a.confidence] - TRUST[b.confidence];
      if (t) return t;
    }
    const ka = key(a, sort);
    const kb = key(b, sort);
    if (ka === null || kb === null) {
      if (ka !== kb) return ka === null ? 1 : -1;
    } else if (ka !== kb) {
      return ka - kb;
    }
    return a.token.rank - b.token.rank;
  });
}
