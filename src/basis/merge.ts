/**
 * Merges the three cost-basis sources into one position per wallet.
 *
 * Amount (what a wallet holds now): top holders > top traders' balance > tape.
 * Top holders report the live balance; traders only sometimes do; the tape only knows
 * what moved inside the window.
 *
 * Basis (average buy price): top holders > top traders > tape. CoinGecko's averages
 * cover the wallet's whole history, while the tape only sees the window, so CoinGecko wins
 * whenever it has a number and the tape fills the gaps.
 */
import type { Holder, Trader } from '../cg/types.ts';
import type { Position, TapePosition } from './types.ts';

export interface MergeInput {
  tape: ReadonlyMap<string, TapePosition>;
  holders?: readonly Holder[] | null;
  traders?: readonly Trader[] | null;
}

export function mergePositions({ tape, holders, traders }: MergeInput): Position[] {
  const out = new Map<string, Position>();

  for (const p of tape.values()) {
    if (p.amount > 0) out.set(p.wallet, { wallet: p.wallet, amount: p.amount, amountSource: 'tape', avgBuyUsd: p.avgBuyUsd, basisSource: 'tape', label: null });
  }

  for (const t of traders ?? []) {
    const prev = out.get(t.address);
    if (t.balance !== null) {
      if (t.balance <= 0) {
        // CoinGecko says they hold nothing now, whatever the tape showed.
        out.delete(t.address);
        continue;
      }
      const basis = t.avgBuyUsd ?? prev?.avgBuyUsd ?? null;
      out.set(t.address, {
        wallet: t.address,
        amount: t.balance,
        amountSource: 'trader',
        avgBuyUsd: basis,
        basisSource: t.avgBuyUsd !== null ? 'trader' : (prev?.basisSource ?? null),
        label: null,
      });
    } else if (prev && t.avgBuyUsd !== null) {
      // Balance unknown: keep the tape's amount but use the full-history average.
      out.set(t.address, { ...prev, avgBuyUsd: t.avgBuyUsd, basisSource: 'trader' });
    }
  }

  for (const h of holders ?? []) {
    const prev = out.get(h.address);
    if (!(h.amount > 0)) continue;
    const basis = h.avgBuyUsd ?? prev?.avgBuyUsd ?? null;
    out.set(h.address, {
      wallet: h.address,
      amount: h.amount,
      amountSource: 'holder',
      avgBuyUsd: basis,
      basisSource: h.avgBuyUsd !== null ? 'holder' : basis !== null ? (prev?.basisSource ?? null) : null,
      label: h.label,
    });
  }

  return [...out.values()].sort((a, b) => b.amount - a.amount);
}
