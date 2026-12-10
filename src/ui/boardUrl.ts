/**
 * The board's address: `/board?d=1h&sort=gap&low=hide`, so a view of it can be linked.
 * Defaults are left out of the URL, and anything unknown falls back to them.
 */
import { SORTS, type SortKey } from '../board/rank.ts';
import { DURATIONS, type Duration } from '../board/trending.ts';
import { AGES, CAPS, NO_FILTERS, type AgeFilter, type BoardFilters, type CapFilter } from './boardView.ts';

export const BOARD_PATH = '/board';

export interface BoardQuery {
  duration: Duration;
  sort: SortKey;
  /** Drop low-coverage rows instead of sinking them. */
  hideLow: boolean;
  filters: BoardFilters;
}

export const DEFAULT_QUERY: BoardQuery = { duration: '6h', sort: 'underwater', hideLow: false, filters: NO_FILTERS };

export function isBoardPath(pathname: string): boolean {
  return /^\/board\/?$/.test(pathname);
}

export function readBoardQuery(search: string): BoardQuery {
  const q = new URLSearchParams(search);
  const d = q.get('d');
  const s = q.get('sort');
  return {
    duration: DURATIONS.includes(d as Duration) ? (d as Duration) : DEFAULT_QUERY.duration,
    sort: SORTS.includes(s as SortKey) ? (s as SortKey) : DEFAULT_QUERY.sort,
    hideLow: q.get('low') === 'hide',
    filters: {
      age: AGES.includes(q.get('age') as AgeFilter) ? (q.get('age') as AgeFilter) : 'any',
      cap: CAPS.includes(q.get('cap') as CapFilter) ? (q.get('cap') as CapFilter) : 'any',
      nearWall: q.get('wall') === 'near',
      goodOnly: q.get('cov') === 'good',
    },
  };
}

export function boardSearch(query: BoardQuery): string {
  const q = new URLSearchParams();
  if (query.duration !== DEFAULT_QUERY.duration) q.set('d', query.duration);
  if (query.sort !== DEFAULT_QUERY.sort) q.set('sort', query.sort);
  if (query.hideLow) q.set('low', 'hide');
  const f = query.filters;
  if (f.age !== 'any') q.set('age', f.age);
  if (f.cap !== 'any') q.set('cap', f.cap);
  if (f.nearWall) q.set('wall', 'near');
  if (f.goodOnly) q.set('cov', 'good');
  return q.size ? `?${q}` : '';
}

/** Rewrites the address bar as the board's controls change; a new sort isn't a new page. */
export function replaceBoardQuery(query: BoardQuery) {
  const next = `${BOARD_PATH}${boardSearch(query)}`;
  if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, '', next);
}

/** A token's full view, opened from the board, with the way back marked. */
export function tokenHref(mint: string): string {
  return `/?${new URLSearchParams({ mint, view: 'waterline', from: 'board' })}`;
}

/** True when the token view was opened from the board, so its back link goes there. */
export function cameFromBoard(search: string): boolean {
  return new URLSearchParams(search).get('from') === 'board';
}
