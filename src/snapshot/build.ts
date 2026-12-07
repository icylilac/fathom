/**
 * Turns what the token view shows into a snapshot. The three walls kept are the nearest ones,
 * because those are the levels a reader checks first: did the price reach them since?
 */
import type { Analysis } from '../analysis/load.ts';
import { MAX_WALLS, type Snapshot, type SnapshotYou } from './payload.ts';

type AnalysisPart = Pick<Analysis, 'token' | 'waterline' | 'walls' | 'coverage' | 'confidence'>;

export interface BuildOptions {
  /** The signer's own position, only when they chose to include it. */
  you?: SnapshotYou | null;
  /** Unix seconds; defaults to now. */
  now?: number;
}

export function buildSnapshot(a: AnalysisPart, opts: BuildOptions = {}): Snapshot {
  const w = a.waterline;
  return {
    mint: a.token.address,
    symbol: a.token.symbol,
    takenAt: opts.now ?? Math.floor(Date.now() / 1000),
    priceUsd: a.token.priceUsd,
    waterlineUsd: w.priceUsd,
    underwaterPct: w.underwaterPct,
    underwaterSupplyPct: w.underwaterSupplyPct,
    knownPct: a.coverage.knownPct,
    confidence: a.confidence,
    walls: [...a.walls]
      .sort((x, y) => x.priceUsd - y.priceUsd)
      .slice(0, MAX_WALLS)
      .map((wall) => ({ priceUsd: wall.priceUsd, sharePct: wall.share * 100 })),
    you: opts.you && opts.you.balance > 0 ? opts.you : null,
  };
}
