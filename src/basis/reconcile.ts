/**
 * Keeps tape-derived amounts consistent with what the top-holders list proves.
 *
 * The tape only sees swaps, not transfers, so a wallet that bought and then moved its tokens
 * elsewhere still looks like it holds them. The live run on a recent token showed tape and
 * trader positions adding up to more than the supply left outside the top 40. Two facts bound
 * them:
 *
 * 1. A wallet missing from the top-holders list holds less than the smallest listed holder.
 * 2. Everything outside the list holds, together, at most the supply the list doesn't cover.
 *
 * Positions over (1) are capped; if the rest still break (2) they are scaled down together.
 */
import type { Holder } from '../cg/types.ts';
import type { Position } from './types.ts';

export interface Reconciled {
  positions: Position[];
  /** Positions cut down to the smallest top holder's balance. */
  capped: number;
  /** Factor applied to every unlisted position to fit the remaining supply (1 = untouched). */
  scale: number;
}

export function reconcile(list: readonly Position[], holders: readonly Holder[] | null | undefined, totalSupply: number | null): Reconciled {
  if (!holders || holders.length === 0) return { positions: [...list], capped: 0, scale: 1 };
  const listed = new Set(holders.map((h) => h.address));
  const floor = Math.min(...holders.map((h) => h.amount));
  let capped = 0;
  const out = list.map((p) => {
    if (listed.has(p.wallet) || p.amount <= floor) return p;
    capped++;
    return { ...p, amount: floor };
  });

  let scale = 1;
  if (totalSupply !== null && totalSupply > 0) {
    const room = Math.max(0, totalSupply - holders.reduce((s, h) => s + h.amount, 0));
    const unlisted = out.reduce((s, p) => s + (listed.has(p.wallet) ? 0 : p.amount), 0);
    if (unlisted > room) scale = unlisted > 0 ? room / unlisted : 1;
  }
  const positions = scale < 1 ? out.map((p) => (listed.has(p.wallet) ? p : { ...p, amount: p.amount * scale })) : out;
  return { positions: positions.sort((a, b) => b.amount - a.amount), capped, scale };
}
