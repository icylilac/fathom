/**
 * "What changed": this read of the board against the last one this browser saved for the same
 * window. New and dropped tokens, big moves in the ranking, swings in the underwater share, and
 * walls the price has reached since. Pure, so every line is tested.
 */
import type { BoardRow } from './row.ts';

export interface SavedRow {
  mint: string;
  symbol: string;
  place: number;
  underwaterPct: number | null;
  priceUsd: number | null;
  wallUsd: number | null;
}

export interface SavedRead {
  at: number;
  rows: SavedRow[];
}

export type ChangeKind = 'wall' | 'new' | 'up' | 'down' | 'underwater' | 'gone';

export interface BoardChange {
  kind: ChangeKind;
  mint: string;
  symbol: string;
  text: string;
}

/** A move in the ranking this big or more gets a line. */
export const MOVE_PLACES = 3;
/** A swing in the underwater share this big (percentage points) or more gets a line. */
export const SWING_POINTS = 5;
export const MAX_CHANGES = 8;

export function saveRows(rows: readonly BoardRow[], at: number): SavedRead {
  return {
    at,
    rows: rows.map((r, i) => ({
      mint: r.token.mint,
      symbol: r.token.symbol,
      place: i + 1,
      underwaterPct: r.underwaterPct,
      priceUsd: r.priceUsd,
      wallUsd: r.wall?.priceUsd ?? null,
    })),
  };
}

const ORDER: Record<ChangeKind, number> = { wall: 0, new: 1, up: 2, down: 3, underwater: 4, gone: 5 };

export function boardChanges(prev: SavedRead | null, now: SavedRead): BoardChange[] {
  if (!prev) return [];
  const before = new Map(prev.rows.map((r) => [r.mint, r]));
  const after = new Set(now.rows.map((r) => r.mint));
  const out: BoardChange[] = [];
  for (const r of now.rows) {
    const p = before.get(r.mint);
    if (!p) {
      out.push({ kind: 'new', mint: r.mint, symbol: r.symbol, text: `${r.symbol} is new on the board, at #${r.place}` });
      continue;
    }
    if (p.wallUsd !== null && r.priceUsd !== null && p.priceUsd !== null && p.priceUsd < p.wallUsd && r.priceUsd >= p.wallUsd)
      out.push({ kind: 'wall', mint: r.mint, symbol: r.symbol, text: `${r.symbol} reached the wall it was below last time` });
    const moved = p.place - r.place;
    if (moved >= MOVE_PLACES) out.push({ kind: 'up', mint: r.mint, symbol: r.symbol, text: `${r.symbol} climbed ${moved} places to #${r.place}` });
    else if (moved <= -MOVE_PLACES) out.push({ kind: 'down', mint: r.mint, symbol: r.symbol, text: `${r.symbol} fell ${-moved} places to #${r.place}` });
    if (p.underwaterPct !== null && r.underwaterPct !== null) {
      const swing = r.underwaterPct - p.underwaterPct;
      if (Math.abs(swing) >= SWING_POINTS)
        out.push({
          kind: 'underwater',
          mint: r.mint,
          symbol: r.symbol,
          text: `${r.symbol}: ${Math.round(r.underwaterPct)}% underwater, ${swing > 0 ? 'up' : 'down'} ${Math.round(Math.abs(swing))} points`,
        });
    }
  }
  for (const p of prev.rows) {
    if (!after.has(p.mint)) out.push({ kind: 'gone', mint: p.mint, symbol: p.symbol, text: `${p.symbol} dropped off the board` });
  }
  return out.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]).slice(0, MAX_CHANGES);
}

/** Saved reads, one per trending window, in localStorage. */
export const BOARD_MEMORY_PREFIX = 'fathom.board.';

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

export function loadRead(storage: Storage | null, duration: string): SavedRead | null {
  try {
    const raw = storage?.getItem(BOARD_MEMORY_PREFIX + duration);
    if (!raw) return null;
    const v = JSON.parse(raw) as SavedRead;
    return typeof v?.at === 'number' && Array.isArray(v.rows) ? v : null;
  } catch {
    return null;
  }
}

export function storeRead(storage: Storage | null, duration: string, read: SavedRead) {
  try {
    storage?.setItem(BOARD_MEMORY_PREFIX + duration, JSON.stringify(read));
  } catch {
    // No storage: the feed just starts fresh next time.
  }
}
