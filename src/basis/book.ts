/**
 * The whole cost-basis engine in one pure call: replay the tape, merge in what CoinGecko
 * knows, fit the result to the top-holders list, drop dust, then measure coverage, the
 * waterline, the walls and the cost profile.
 * No I/O here, so it runs the same in the browser, in scripts and in tests.
 */
import type { Holder, Trade, Trader } from '../cg/types.ts';
import { costProfile, type Bin } from './bins.ts';
import { basisCoverage, confidence, type BasisCoverage, type Confidence } from './coverage.ts';
import { dropDust, type DustOptions } from './dust.ts';
import { replayTape } from './ledger.ts';
import { mergePositions } from './merge.ts';
import { reconcile } from './reconcile.ts';
import type { Position } from './types.ts';
import { findWalls, type Wall, type WallOptions } from './walls.ts';
import { waterline, type Waterline } from './waterline.ts';

export interface BookInput {
  trades: readonly Trade[];
  holders?: readonly Holder[] | null;
  traders?: readonly Trader[] | null;
  priceUsd: number | null;
  totalSupply: number | null;
}

export interface BookOptions {
  dust?: DustOptions;
  walls?: WallOptions;
  /** Bins in the cost profile drawn beside the chart. Default 32. */
  profileBins?: number;
}

export interface Book {
  positions: Position[];
  coverage: BasisCoverage;
  confidence: Confidence;
  waterline: Waterline;
  walls: Wall[];
  /** Every priced position bucketed across the range of bases, for the side profile. */
  profile: Bin[];
  /** Wallets on the tape that sold tokens we never saw them buy. */
  unseenSellers: number;
  /** How tape and trader amounts were brought in line with the top-holders list. */
  reconciled: { capped: number; scale: number };
}

/** Range of bases worth drawing: the bulk of the book, ignoring the most extreme 1% of supply each side. */
export function profileRange(list: readonly Position[], priceUsd: number | null): [number, number] | null {
  const priced = list.filter((p) => p.avgBuyUsd !== null && p.avgBuyUsd > 0).sort((a, b) => a.avgBuyUsd! - b.avgBuyUsd!);
  const total = priced.reduce((s, p) => s + p.amount, 0);
  if (total <= 0) return null;
  let acc = 0;
  let lo = priced[0]!.avgBuyUsd!;
  let hi = priced[priced.length - 1]!.avgBuyUsd!;
  for (const p of priced) {
    acc += p.amount;
    if (acc >= total * 0.01) {
      lo = p.avgBuyUsd!;
      break;
    }
  }
  acc = 0;
  for (let i = priced.length - 1; i >= 0; i--) {
    acc += priced[i]!.amount;
    if (acc >= total * 0.01) {
      hi = priced[i]!.avgBuyUsd!;
      break;
    }
  }
  if (priceUsd !== null && priceUsd > 0) {
    lo = Math.min(lo, priceUsd);
    hi = Math.max(hi, priceUsd);
  }
  return hi > lo ? [lo, hi] : [lo * 0.9, hi * 1.1];
}

export function buildBook(input: BookInput, opts: BookOptions = {}): Book {
  const tape = replayTape(input.trades);
  const merged = mergePositions({ tape, holders: input.holders, traders: input.traders });
  const { positions: fitted, capped, scale } = reconcile(merged, input.holders, input.totalSupply);
  const positions = dropDust(fitted, input.priceUsd, input.totalSupply, opts.dust);
  const coverage = basisCoverage(positions, input.totalSupply);
  const range = profileRange(positions, input.priceUsd);
  let unseenSellers = 0;
  for (const p of tape.values()) if (p.unseenSold > 0) unseenSellers++;
  return {
    positions,
    coverage,
    confidence: confidence(coverage),
    waterline: waterline(positions, input.priceUsd, input.totalSupply),
    walls: findWalls(positions, input.priceUsd, input.totalSupply, opts.walls),
    profile: range ? costProfile(positions, range[0], range[1], opts.profileBins ?? 32) : [],
    unseenSellers,
    reconciled: { capped, scale },
  };
}
