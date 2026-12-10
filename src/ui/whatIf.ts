/**
 * "What if the price were here?": the token view's numbers worked out at a price the reader
 * drags to on the chart. Pure, so the arithmetic behind the readout is tested without a DOM.
 */
import type { Position } from '../basis/types.ts';
import { pct, signedPct, usd } from './format.ts';

/** Percent (0–100) of the priced supply whose holders paid more than `priceUsd`, or null when nothing is priced. */
export function underwaterAt(positions: readonly Position[], priceUsd: number): number | null {
  let amount = 0;
  let under = 0;
  for (const p of positions) {
    if (p.avgBuyUsd === null || !(p.amount > 0)) continue;
    amount += p.amount;
    if (p.avgBuyUsd > priceUsd) under += p.amount;
  }
  return amount > 0 ? (under / amount) * 100 : null;
}

export interface WallLike {
  priceUsd: number;
  /** Share of today's underwater supply in this wall (0–1). */
  share: number;
}

export interface WallsPassed<W extends WallLike> {
  /** Walls between today's price and the target: a rally to the target has to get through them. */
  crossed: W[];
  /** Walls still above the target. */
  left: W[];
  /** Share of today's underwater supply sitting in the crossed walls (0–1). */
  crossedShare: number;
}

/** Splits the walls into those a move from `fromUsd` to `toUsd` passes through, and those still ahead. */
export function wallsPassed<W extends WallLike>(walls: readonly W[], fromUsd: number, toUsd: number): WallsPassed<W> {
  const up = toUsd > fromUsd;
  const crossed = up ? walls.filter((w) => w.priceUsd > fromUsd && w.priceUsd <= toUsd) : [];
  const left = walls.filter((w) => w.priceUsd > Math.max(fromUsd, toUsd));
  return { crossed, left, crossedShare: crossed.reduce((s, w) => s + w.share, 0) };
}

export interface YouAt {
  valueUsd: number;
  /** Value at the target minus what the position cost. */
  unrealizedUsd: number;
  /** Target over your average, minus 1. */
  returnPct: number;
  /** Change in the position's value from today's price to the target. */
  changeUsd: number;
}

/** Your position valued at the target price, against your average and against today. */
export function youAt(balance: number, basisUsd: number, nowUsd: number, targetUsd: number): YouAt | null {
  if (!(balance > 0) || !(basisUsd > 0) || !(targetUsd > 0) || !(nowUsd > 0)) return null;
  const valueUsd = balance * targetUsd;
  return {
    valueUsd,
    unrealizedUsd: valueUsd - balance * basisUsd,
    returnPct: targetUsd / basisUsd - 1,
    changeUsd: valueUsd - balance * nowUsd,
  };
}

export interface WhatIfInput<W extends WallLike> {
  positions: readonly Position[];
  walls: readonly W[];
  nowUsd: number;
  avgEntryUsd: number | null;
  /** Your balance and average, when a wallet with a position is chosen. */
  you?: { balance: number; basisUsd: number } | null;
}

export interface WhatIf<W extends WallLike> {
  targetUsd: number;
  /** Target over today's price, minus 1. */
  move: number;
  underwaterNowPct: number | null;
  underwaterPct: number | null;
  /** Target over the holders' avg entry, minus 1. */
  vsAvgEntry: number | null;
  walls: WallsPassed<W>;
  you: YouAt | null;
}

export function whatIf<W extends WallLike>(input: WhatIfInput<W>, targetUsd: number): WhatIf<W> {
  const { positions, walls, nowUsd, avgEntryUsd, you } = input;
  return {
    targetUsd,
    move: targetUsd / nowUsd - 1,
    underwaterNowPct: underwaterAt(positions, nowUsd),
    underwaterPct: underwaterAt(positions, targetUsd),
    vsAvgEntry: avgEntryUsd !== null && avgEntryUsd > 0 ? targetUsd / avgEntryUsd - 1 : null,
    walls: wallsPassed(walls, nowUsd, targetUsd),
    you: you ? youAt(you.balance, you.basisUsd, nowUsd, targetUsd) : null,
  };
}

/** The readout's lines, in the order they're shown. */
export function whatIfLines<W extends WallLike>(w: WhatIf<W>, symbol: string): string[] {
  const lines: string[] = [];
  lines.push(`At ${usd(w.targetUsd)}, ${symbol} would be ${signedPct(w.move)} from here.`);
  if (w.underwaterPct !== null && w.underwaterNowPct !== null) {
    const fewer = w.underwaterPct < w.underwaterNowPct;
    lines.push(
      Math.abs(w.underwaterPct - w.underwaterNowPct) < 0.05
        ? `About ${pct(w.underwaterPct)} of the priced supply would still be underwater.`
        : `${pct(w.underwaterPct)} of the priced supply would be underwater, ${fewer ? 'down' : 'up'} from ${pct(w.underwaterNowPct)} today.`,
    );
  }
  if (w.vsAvgEntry !== null)
    lines.push(
      Math.abs(w.vsAvgEntry) < 0.005
        ? "That's right at the holders' avg entry: the average holder breaks even."
        : `That's ${signedPct(w.vsAvgEntry)} against the holders' avg entry${w.vsAvgEntry > 0 ? ': the average holder is in profit' : ''}.`,
    );
  const n = w.walls.crossed.length;
  if (n)
    lines.push(
      `On the way it crosses ${n} breakeven ${n === 1 ? 'wall' : 'walls'}, where ${pct(w.walls.crossedShare * 100)} of today's underwater supply gets its money back.`,
    );
  else if (w.move > 0 && w.walls.left.length) lines.push(`No breakeven wall before it; the next one is at ${usd(w.walls.left[0]!.priceUsd)}.`);
  return lines;
}

export interface Jump {
  key: string;
  label: string;
  priceUsd: number;
}

/**
 * The levels worth jumping to, nearest first: the next wall up, the holders' avg entry and your
 * breakeven. The handle snaps to the same levels when dragged close.
 */
export function whatIfJumps(nowUsd: number | null, avgEntryUsd: number | null, walls: readonly WallLike[], youUsd: number | null): Jump[] {
  const out: Jump[] = [];
  const next = nowUsd !== null ? walls.filter((w) => w.priceUsd > nowUsd).sort((a, b) => a.priceUsd - b.priceUsd)[0] : undefined;
  if (next) out.push({ key: 'wall', label: 'Next wall', priceUsd: next.priceUsd });
  if (avgEntryUsd !== null && avgEntryUsd > 0) out.push({ key: 'avg', label: 'Avg entry', priceUsd: avgEntryUsd });
  if (youUsd !== null && youUsd > 0) out.push({ key: 'you', label: 'Your breakeven', priceUsd: youUsd });
  if (nowUsd === null) return out;
  return out.sort((a, b) => Math.abs(Math.log(a.priceUsd / nowUsd)) - Math.abs(Math.log(b.priceUsd / nowUsd)));
}
