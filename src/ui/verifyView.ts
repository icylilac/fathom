/**
 * What the verify page says about a snapshot: one row per check, with a tone, and plain lines
 * about what happened after. Pure, so every verdict's wording is tested.
 */
import type { Verification } from '../snapshot/verify.ts';
import { shortAddress } from '../solana/address.ts';
import { finePct, shortDate, signedPct, usd } from './format.ts';

export type Found = Extract<Verification, { status: 'found' }>;
export type Tone = 'good' | 'warn' | 'bad' | 'info';

export interface CheckRow {
  tone: Tone;
  title: string;
  body: string;
}

/** 40 → "40 seconds", 720 → "12 minutes", 10800 → "3 hours", 432000 → "5 days". */
export function duration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (s < 90) return unit(s, 'second');
  if (s < 90 * 60) return unit(Math.round(s / 60), 'minute');
  if (s < 36 * 3600) return unit(Math.round(s / 3600), 'hour');
  return unit(Math.round(s / 86400), 'day');
}

export function verifyChecks(v: Found): CheckRow[] {
  const s = v.snapshot;
  const rows: CheckRow[] = [
    {
      tone: 'good',
      title: 'Recorded on Solana',
      body: `In slot ${v.slot.toLocaleString('en-US')}${v.blockTime ? `, ${shortDate(v.blockTime * 1000)}` : ''}. A memo on chain can't be edited or backdated.`,
    },
    {
      tone: 'info',
      title: `Signed by ${shortAddress(v.signer)}`,
      body: 'The wallet that signed and paid for it. Fathom only knows the address, not who owns it.',
    },
  ];

  const t = v.timing;
  if (t.kind === 'on-time')
    rows.push({ tone: 'good', title: 'Written right after the analysis', body: `${duration(t.delaySec)} after the numbers were taken.` });
  else if (t.kind === 'late')
    rows.push({
      tone: 'warn',
      title: 'Written well after the analysis',
      body: `${duration(t.delaySec)} after the time in the memo. The numbers may have been stale when written.`,
    });
  else if (t.kind === 'ahead')
    rows.push({
      tone: 'bad',
      title: 'The memo is dated after it was written',
      body: `Its analysis time is ${duration(t.aheadSec)} after the block. A clock was wrong, or it was made by hand.`,
    });
  else rows.push({ tone: 'info', title: 'No block time', body: 'The node did not report when this block was made, so the timing can’t be checked.' });

  const p = v.price;
  if (p.kind === 'match')
    rows.push({
      tone: 'good',
      title: 'The price matches CoinGecko at the time',
      body: `${usd(s.priceUsd)} in the memo; CoinGecko's 15-minute candles around it ran ${usd(p.lowUsd)} to ${usd(p.highUsd)}.`,
    });
  else if (p.kind === 'off')
    rows.push({
      tone: 'bad',
      title: "The price doesn't match CoinGecko at the time",
      body: `${usd(s.priceUsd)} in the memo is ${finePct(p.off)} ${p.off > 0 ? 'above' : 'below'} the ${usd(p.lowUsd)} to ${usd(p.highUsd)} range CoinGecko recorded. Treat its other numbers with care.`,
    });
  else rows.push({ tone: 'info', title: 'Price not checked', body: 'CoinGecko has no candles around that time to check the price against.' });

  rows.push({
    tone: 'info',
    title: 'What this can’t prove',
    body: 'The holders’ avg entry and the walls are Fathom’s estimate at the time. The chain proves they were published then, by this wallet; it can’t prove they weren’t edited before signing. Open today’s check to compare.',
  });
  return rows;
}

/** One-line answers to "what happened after?". */
export function sinceLines(v: Found): string[] {
  const s = v.snapshot;
  const n = v.since;
  const lines: string[] = [];
  if (n.priceNowUsd !== null && n.change !== null) lines.push(`${s.symbol} is ${usd(n.priceNowUsd)} now, ${signedPct(n.change)} since the snapshot.`);
  if (n.highUsd !== null && n.lowUsd !== null) lines.push(`It has traded between ${usd(n.lowUsd)} and ${usd(n.highUsd)} since.`);
  if (n.touchedWaterline !== null && s.waterlineUsd !== null) {
    lines.push(
      n.touchedWaterline
        ? `The price has been back above the holders' avg entry (${usd(s.waterlineUsd)}) since: holders at the average broke even.`
        : `The price hasn't reached the holders' avg entry (${usd(s.waterlineUsd)}) since: the average holder is still underwater.`,
    );
  }
  const reached = n.walls.filter((w) => w.reached).length;
  if (n.walls.length && n.highUsd !== null) lines.push(`${reached} of ${n.walls.length} breakeven ${n.walls.length === 1 ? 'wall' : 'walls'} reached since.`);
  if (!lines.length) lines.push('CoinGecko could not be reached for prices since the snapshot.');
  return lines;
}

export type MemoPart = { kind: 'tag' | 'key' | 'value' | 'space'; text: string };

/** Splits a memo into its version tag and key=value pairs, so the receipt can set them like code. */
export function memoParts(memo: string): MemoPart[] {
  const out: MemoPart[] = [];
  memo.split(/(\s+)/).forEach((word, i) => {
    if (!word) return;
    if (/^\s+$/.test(word)) out.push({ kind: 'space', text: word });
    else if (i === 0 && !word.includes('=')) out.push({ kind: 'tag', text: word });
    else {
      const eq = word.indexOf('=');
      if (eq > 0) {
        out.push({ kind: 'key', text: word.slice(0, eq + 1) });
        out.push({ kind: 'value', text: word.slice(eq + 1) });
      } else out.push({ kind: 'value', text: word });
    }
  });
  return out;
}

/** The light beside each check: green for passed, amber for a caution, red for failed, grey for not checked. */
export function checkLight(tone: Tone): 'green' | 'amber' | 'red' | 'grey' {
  return tone === 'good' ? 'green' : tone === 'warn' ? 'amber' : tone === 'bad' ? 'red' : 'grey';
}
