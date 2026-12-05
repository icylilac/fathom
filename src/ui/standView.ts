/**
 * What the "where you stand" panel shows for a loaded wallet: the basis in force (its own, or the
 * one the user typed in) and every measure computed from it. Pure, so it is tested without a DOM.
 */
import type { Analysis } from '../analysis/load.ts';
import type { WalletPosition } from '../analysis/position.ts';
import { whereYouStand, type Stand } from '../basis/stand.ts';

export interface StandView {
  /** The position, with the manual price swapped in as its basis when one was entered. */
  position: WalletPosition;
  stand: Stand | null;
  /** True when the wallet holds none of the token. */
  empty: boolean;
}

type AnalysisPart = Pick<Analysis, 'token' | 'positions' | 'waterline' | 'walls' | 'traders' | 'candles'>;

export function standView(a: AnalysisPart, p: WalletPosition, manualUsd: number | null): StandView {
  const position: WalletPosition = manualUsd !== null && manualUsd > 0 ? { ...p, avgBuyUsd: manualUsd, source: 'manual' } : p;
  const empty = !(p.balance > 0);
  const stand =
    !empty && position.avgBuyUsd !== null && position.avgBuyUsd > 0
      ? whereYouStand({
          wallet: p.wallet,
          amount: p.balance,
          basis: position.avgBuyUsd,
          priceUsd: a.token.priceUsd,
          positions: a.positions,
          waterlineUsd: a.waterline.priceUsd,
          walls: a.walls,
          traders: a.traders,
          candles: a.candles,
        })
      : null;
  return { position, stand, empty };
}

/** Parses a typed price like "0.0012", "$0.0012" or "1,250.5"; null for anything else. */
export function parsePrice(text: string): number | null {
  const t = text.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d*\.?\d+(e-?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}
