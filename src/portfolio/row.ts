/**
 * One line of the portfolio: a token the wallet holds, read like the board (a quick read of its
 * holders), with the wallet placed on it: what it paid, its P/L, how it ranks against the other
 * holders and where it sits against the avg entry and the next wall.
 */
import type { Analysis } from '../analysis/load.ts';
import type { BasisSource, WalletPosition } from '../analysis/position.ts';
import type { Confidence } from '../basis/coverage.ts';
import { standView } from '../ui/standView.ts';

export interface PortfolioRow {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  balance: number;
  priceUsd: number | null;
  valueUsd: number | null;
  avgBuyUsd: number | null;
  source: BasisSource | null;
  unrealizedUsd: number | null;
  returnPct: number | null;
  /** Percent (0–100) of the other priced supply that paid more than this wallet. */
  boughtLowerThanPct: number | null;
  avgEntryUsd: number | null;
  /** Price over the holders' avg entry, minus 1. */
  gap: number | null;
  /** The next wall above the price, if any. */
  nextWallUsd: number | null;
  confidence: Confidence;
}

type AnalysisPart = Pick<Analysis, 'token' | 'positions' | 'waterline' | 'walls' | 'traders' | 'candles' | 'confidence'>;

export function portfolioRow(a: AnalysisPart, p: WalletPosition): PortfolioRow {
  const v = standView(a, p, null);
  const s = v.stand;
  const price = a.token.priceUsd;
  return {
    mint: a.token.address,
    symbol: a.token.symbol,
    name: a.token.name,
    image: a.token.image,
    balance: p.balance,
    priceUsd: price,
    valueUsd: price !== null ? p.balance * price : null,
    avgBuyUsd: v.position.avgBuyUsd,
    source: v.position.source,
    unrealizedUsd: s?.pnl?.unrealizedUsd ?? null,
    returnPct: s?.pnl?.returnPct ?? null,
    boughtLowerThanPct: s?.rank?.boughtLowerThan ?? null,
    avgEntryUsd: a.waterline.priceUsd,
    gap: a.waterline.gap,
    nextWallUsd: a.walls.find((w) => w.distance > 0)?.priceUsd ?? null,
    confidence: a.confidence,
  };
}

/** The portfolio's totals over the tokens read in full: value, cost where known, and P/L. */
export function portfolioTotals(rows: readonly PortfolioRow[]): { valueUsd: number; costUsd: number; unrealizedUsd: number; known: number } {
  let valueUsd = 0;
  let costUsd = 0;
  let known = 0;
  for (const r of rows) {
    if (r.valueUsd === null) continue;
    valueUsd += r.valueUsd;
    if (r.avgBuyUsd !== null && r.unrealizedUsd !== null) {
      costUsd += r.balance * r.avgBuyUsd;
      known++;
    }
  }
  const unrealizedUsd = rows.reduce((s, r) => s + (r.unrealizedUsd ?? 0), 0);
  return { valueUsd, costUsd, unrealizedUsd, known };
}
