/**
 * Plain-language notes for "where you stand": where the wallet's buy price came from, how much
 * to trust it, and how much of the market it was compared against. Pure, so the wording is
 * tested with the numbers it describes.
 */
import type { BasisSource, WalletPosition } from '../analysis/position.ts';
import type { Stand } from '../basis/stand.ts';
import { pct } from './format.ts';

export type BasisConfidence = 'good' | 'partial' | 'low' | 'manual';

export const SOURCE_LABEL: Record<BasisSource, string> = {
  holder: 'CoinGecko top holders',
  trader: 'CoinGecko top traders',
  tape: 'the recent trade tape',
  rpc: 'your own transactions',
  manual: 'the price you entered',
};

type PositionPart = Pick<WalletPosition, 'balance' | 'source' | 'listed' | 'reconstruction' | 'history'>;

/** Share (0–1) of the balance that the tape's replay of this wallet accounts for. */
function tapeShare(p: PositionPart): number {
  const t = p.listed.tape;
  return t && p.balance > 0 ? Math.min(1, t.amount / p.balance) : 0;
}

export function basisConfidence(p: PositionPart): BasisConfidence {
  switch (p.source) {
    case 'holder':
    case 'trader':
      return 'good';
    case 'manual':
      return 'manual';
    case 'tape': {
      const t = p.listed.tape;
      const share = tapeShare(p);
      if (t && t.unseenSold === 0 && share >= 0.95) return 'good';
      return share >= 0.5 ? 'partial' : 'low';
    }
    case 'rpc': {
      const r = p.reconstruction;
      if (!r) return 'low';
      // Tokens that arrived by transfer are valued at the market, not at what anyone paid for them.
      if (r.complete) return r.pricedBy.market > 0.5 ? 'partial' : 'good';
      return r.explained >= 0.5 ? 'partial' : 'low';
    }
    default:
      return 'low';
  }
}

/** One line on where the buy price came from and how complete it is. */
export function basisNote(p: PositionPart): string {
  if (p.source === null) return 'No buy price found for this wallet. Enter your own to see where you stand.';
  const from = `Your buy price comes from ${SOURCE_LABEL[p.source]}`;
  switch (p.source) {
    case 'holder':
    case 'trader':
      return `${from}, which averages every buy the wallet ever made.`;
    case 'manual':
      return `${from}. Everything below is measured from it.`;
    case 'tape': {
      const t = p.listed.tape;
      const unseen = t && t.unseenSold > 0 ? ' It also sold tokens bought before the window, so older buys are missing.' : '';
      return `${from}: buys in the last 30 days only, covering ${pct(tapeShare(p) * 100)} of your balance.${unseen}`;
    }
    case 'rpc': {
      const r = p.reconstruction;
      const h = p.history;
      if (!r || !h) return `${from}.`;
      const read = `${h.read} of ${h.signatures.toLocaleString('en-US')}${h.moreSignatures ? '+' : ''} transactions`;
      if (r.complete) return `${from}: rebuilt from ${read}, back to when the wallet held none. It covers your whole balance.`;
      return `${from}: rebuilt from ${read}, which explain ${pct(r.explained * 100)} of your balance. Older buys were not read, so treat it as a partial view.`;
    }
  }
}

/** How each priced buy was valued, for a rebuilt basis. */
export function pricingNote(p: PositionPart): string | null {
  const r = p.reconstruction;
  if (p.source !== 'rpc' || !r) return null;
  const parts = [
    r.pricedBy.usd > 0 ? `${pct(r.pricedBy.usd * 100)} from the USDC or USDT paid` : null,
    r.pricedBy.sol > 0 ? `${pct(r.pricedBy.sol * 100)} from the SOL paid, at that day's SOL price` : null,
    r.pricedBy.market > 0 ? `${pct(r.pricedBy.market * 100)} at the market price when it arrived (transfers, or swaps from other tokens)` : null,
  ].filter(Boolean);
  const unpriced = r.unpricedBuys > 0 ? ' Some tokens arrived when CoinGecko had no price, and are left out.' : '';
  return parts.length ? `Tokens bought were priced ${parts.join(', ')}.${unpriced}` : null;
}

/** Notes for the panel: source, pricing, what the comparison covers, and what is never done. */
export function standNotes(p: PositionPart, s: Stand | null, knownSupplyPct: number | null): string[] {
  const notes = [basisNote(p)];
  const pricing = pricingNote(p);
  if (pricing) notes.push(pricing);
  if (p.history && p.history.skippedAccounts > 0) notes.push(`${p.history.skippedAccounts} smaller token accounts of this wallet were not read.`);
  if (s?.rank) {
    notes.push(
      `Holder comparisons cover the ${s.rank.wallets.toLocaleString('en-US')} wallets with a known buy price, ${pct(knownSupplyPct)} of supply. The rest of the supply may have bought anywhere.`,
    );
  }
  notes.push('Fathom only read your public address. It never asked to sign anything.');
  return notes;
}
