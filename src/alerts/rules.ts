/**
 * Price alerts: a level and a direction for one token. A rule fires once, the first time a price
 * check sees the price cross its level in that direction. Pure, so every crossing is tested.
 *
 *   wall       crosses the next breakeven wall (up)
 *   avg-entry  reclaims the holders' avg entry (up), or loses it (down) if the price is above it now
 *   breakeven  hits my breakeven: my average buy price
 *   price      a custom price, either way
 */

export type AlertKind = 'wall' | 'avg-entry' | 'breakeven' | 'price';
export type Direction = 'up' | 'down';

export interface AlertRule {
  id: string;
  mint: string;
  symbol: string;
  kind: AlertKind;
  levelUsd: number;
  direction: Direction;
  createdAt: number;
  /** When it fired, or null while it is waiting. */
  firedAt: number | null;
  /** The price that fired it. */
  firedPriceUsd: number | null;
}

export const KIND_LABEL: Record<AlertKind, string> = {
  wall: 'Crosses the next wall',
  'avg-entry': 'Reclaims the avg entry',
  breakeven: 'Hits my breakeven',
  price: 'Custom price',
};

/** Up when the level is above the price now, down when below. */
export function directionTo(levelUsd: number, nowUsd: number): Direction {
  return levelUsd >= nowUsd ? 'up' : 'down';
}

/**
 * True once the price has reached the rule's level in its direction. The direction is set from
 * the price when the rule was made, so being past the level means the price crossed it since.
 */
export function crossed(rule: Pick<AlertRule, 'levelUsd' | 'direction'>, nowUsd: number): boolean {
  return rule.direction === 'up' ? nowUsd >= rule.levelUsd : nowUsd <= rule.levelUsd;
}

/** The words for a rule: "USELESS crosses the next wall at $0.0884". */
export function describeRule(r: Pick<AlertRule, 'symbol' | 'kind' | 'levelUsd' | 'direction'>, usd: (n: number) => string): string {
  const at = usd(r.levelUsd);
  switch (r.kind) {
    case 'wall':
      return `${r.symbol} crosses the next wall at ${at}`;
    case 'avg-entry':
      return r.direction === 'up' ? `${r.symbol} reclaims the holders' avg entry at ${at}` : `${r.symbol} loses the holders' avg entry at ${at}`;
    case 'breakeven':
      return `${r.symbol} hits your breakeven at ${at}`;
    default:
      return `${r.symbol} ${r.direction === 'up' ? 'rises to' : 'falls to'} ${at}`;
  }
}

export interface AlertOption {
  kind: Exclude<AlertKind, 'price'>;
  levelUsd: number;
}

/**
 * The ready-made rules a token offers right now: its next wall above the price, its avg entry
 * (to reclaim from below, or to lose from above), and your breakeven when you hold it below water.
 */
export function alertOptions(nowUsd: number | null, avgEntryUsd: number | null, nextWallUsd: number | null, youBasisUsd: number | null): AlertOption[] {
  if (nowUsd === null || !(nowUsd > 0)) return [];
  const out: AlertOption[] = [];
  if (nextWallUsd !== null && nextWallUsd > nowUsd) out.push({ kind: 'wall', levelUsd: nextWallUsd });
  if (avgEntryUsd !== null && avgEntryUsd > 0) out.push({ kind: 'avg-entry', levelUsd: avgEntryUsd });
  if (youBasisUsd !== null && youBasisUsd > 0) out.push({ kind: 'breakeven', levelUsd: youBasisUsd });
  return out;
}
