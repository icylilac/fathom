/**
 * Replays the trade tape into per-wallet positions using average cost.
 *
 * Why average cost and not FIFO: a holder's breakeven is the average they paid for what they
 * still hold, and that is the number that decides when they sell to "get out even". It is also
 * what CoinGecko reports for top holders and traders, so tape-derived and CoinGecko-derived
 * bases can be compared and merged directly. Under average cost a sell doesn't change the
 * basis of what is left, which keeps the result independent of how a wallet split its exits.
 */
import type { Trade } from '../cg/types.ts';
import type { TapePosition } from './types.ts';

/** Relative tolerance for "sold everything", so float dust doesn't leave phantom positions. */
const CLOSE_EPS = 1e-9;

interface Book {
  qty: number;
  cost: number;
  pos: TapePosition;
}

/**
 * Oldest first. Within the same second a routed swap can receive the token and pass it on in one
 * transaction, so buys go before sells to keep that hop from looking like a sale of old inventory.
 */
export function chronological(trades: readonly Trade[]): Trade[] {
  return [...trades].sort((a, b) => a.timestamp - b.timestamp || (a.side === b.side ? 0 : a.side === 'buy' ? -1 : 1));
}

export function replayTape(trades: readonly Trade[]): Map<string, TapePosition> {
  const books = new Map<string, Book>();
  for (const t of chronological(trades)) {
    // A transfer out needs no price: it only reduces the position.
    const priced = t.priceUsd > 0 || (t.transfer === true && t.side === 'sell');
    if (t.anomalous || !(t.amount > 0) || !priced) continue;
    let b = books.get(t.wallet);
    if (!b) {
      b = {
        qty: 0,
        cost: 0,
        pos: { wallet: t.wallet, amount: 0, avgBuyUsd: null, bought: 0, boughtUsd: 0, sold: 0, unseenSold: 0, realizedUsd: 0, trades: 0 },
      };
      books.set(t.wallet, b);
    }
    b.pos.trades++;
    if (t.side === 'buy') {
      b.qty += t.amount;
      b.cost += t.amount * t.priceUsd;
      b.pos.bought += t.amount;
      b.pos.boughtUsd += t.amount * t.priceUsd;
    } else {
      b.pos.sold += t.amount;
      // Only the part we saw bought has a known cost; a transfer out realizes nothing.
      if (!t.transfer && b.qty > 0) b.pos.realizedUsd += Math.min(t.amount, b.qty) * (t.priceUsd - b.cost / b.qty);
      if (t.amount >= b.qty * (1 - CLOSE_EPS)) {
        // Sold all we saw them buy, and possibly more: the excess came from inventory we never saw.
        b.pos.unseenSold += Math.max(0, t.amount - b.qty);
        b.qty = 0;
        b.cost = 0;
      } else {
        // Average cost: the remaining tokens keep the same average.
        b.cost -= t.amount * (b.cost / b.qty);
        b.qty -= t.amount;
      }
    }
  }

  const out = new Map<string, TapePosition>();
  for (const [wallet, b] of books) {
    out.set(wallet, { ...b.pos, amount: b.qty, avgBuyUsd: b.qty > 0 ? b.cost / b.qty : null });
  }
  return out;
}
