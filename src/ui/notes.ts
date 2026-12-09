/**
 * Plain-language notes on where the numbers came from and how far to trust them. Pure, so
 * the wording is tested alongside the numbers it describes.
 */
import type { Analysis } from '../analysis/load.ts';
import { pct, shortDate } from './format.ts';

export interface CoverageBanner {
  level: 'low' | 'partial';
  title: string;
  body: string;
}

type NoteInput = Pick<Analysis, 'coverage' | 'confidence' | 'tape' | 'sources' | 'reconciled' | 'unseenSellers' | 'positions' | 'calls'>;

export function coverageBanner(a: NoteInput): CoverageBanner | null {
  if (a.confidence === 'good') return null;
  if (a.coverage.withBasis === 0) {
    return {
      level: 'low',
      title: 'No buy prices found',
      body: "Neither CoinGecko nor the recent trade tape could price any holder of this token, so there is no holders' avg entry yet.",
    };
  }
  if (a.confidence === 'low') {
    return {
      level: 'low',
      title: `Low coverage: only ${pct(a.coverage.knownPct)} of supply has a known buy price`,
      body: "Treat the holders' avg entry and the walls as a sketch of recent buyers, not the whole holder base. Large old holders, pools and exchanges are not priced.",
    };
  }
  return {
    level: 'partial',
    title: `Partial coverage: ${pct(a.coverage.knownPct)} of supply has a known buy price`,
    body: "The holders' avg entry reflects the holders we can price. The rest of the supply may have bought elsewhere.",
  };
}

export function dataNotes(a: NoteInput): string[] {
  const c = a.coverage;
  const notes: string[] = [];
  notes.push(
    `Buy prices: ${pct(c.bySourcePct.holder)} of supply from CoinGecko top holders, ${pct(c.bySourcePct.trader)} from top traders and ${pct(c.bySourcePct.tape)} rebuilt from the trade tape.`,
  );
  if (c.unpricedPct !== null && c.unpricedPct > 0) {
    notes.push(`${pct(c.unpricedPct)} of supply sits in wallets we found but cannot price, usually pools, exchanges or wallets older than the index.`);
  }
  if (a.sources.holders === null) notes.push('Top holders were not available for this token.');
  if (a.sources.traders === null) notes.push('Top traders were not available: CoinGecko only has them for tokens created after Sep 2023.');

  const t = a.tape;
  if (t.trades === 0) {
    notes.push(`The trade tape had no trades over $${t.minTradeUsd} in the last ${Math.round((t.to - t.from) / 86400)} days.`);
  } else {
    notes.push(
      `Trade tape: ${t.trades.toLocaleString('en-US')} trades over $${t.minTradeUsd} from ${shortDate(t.oldest)} to ${shortDate(t.newest)}${t.truncated ? `, stopped at ${t.pages} pages; older trades were not read` : ''}.`,
    );
  }
  if (a.unseenSellers > 0) {
    notes.push(
      `${a.unseenSellers.toLocaleString('en-US')} wallets sold tokens bought before the tape starts; their remaining balance is unknown unless CoinGecko lists them.`,
    );
  }
  if (a.reconciled.capped > 0 || a.reconciled.scale < 1) {
    notes.push(
      `Tape balances were trimmed to agree with the top-holders list (${a.reconciled.capped} capped${a.reconciled.scale < 1 ? `, the rest scaled by ${a.reconciled.scale.toFixed(2)}` : ''}): the tape sees swaps but not transfers.`,
    );
  }
  notes.push('Cost basis is the average cost of tokens still held, the same method CoinGecko uses, so a holder breaks even at their average.');
  notes.push(`${a.calls} CoinGecko calls for this analysis.`);
  return notes;
}
