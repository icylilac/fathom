/**
 * "Updated 12s ago ↻": when the numbers on screen were read, counting up, with a button that
 * reads them again. Shared by the board and the token view.
 */
import { useEffect, useState } from 'react';
import { ago, shortDate } from './format.ts';

/** The clock, ticking once a second while something on screen counts from it. */
function useNow(periodMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), periodMs);
    return () => clearInterval(id);
  }, [periodMs]);
  return now;
}

export function UpdatedAgo({ at, onRefresh, busy = false }: { at: number; onRefresh: () => void; busy?: boolean }) {
  const now = useNow();
  return (
    <p className="updated">
      <span className="num" title={shortDate(at)}>
        Updated {ago(at, now)}
      </span>
      <button type="button" className="refresh" onClick={onRefresh} disabled={busy} aria-label="Read it again" title="Read it again">
        ↻
      </button>
    </p>
  );
}
