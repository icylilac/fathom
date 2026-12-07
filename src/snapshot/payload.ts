/**
 * A snapshot is a token's waterline at one moment, written into a Solana memo so anyone can
 * check later what Fathom showed and when. The memo is plain text, readable on any explorer:
 *
 *   fathom/1 mint=Dz9m…bonk sym=USELESS t=1765011234 px=0.2312 wl=0.3104 uw=62.4 uws=40.1
 *     kn=71.2 cf=good walls=0.4:41.2,0.52:18.5 you=0.1975:12500
 *
 * (one line on chain). Fields are space-separated key=value pairs after the version tag. Numbers
 * keep four significant digits, which is all the panel shows and keeps the memo short. A missing
 * number is written "-". Readers ignore keys they don't know, so later versions can add fields.
 *
 *   mint   the token                         px    price in USD
 *   sym    its symbol, letters and digits    wl    the waterline (supply-weighted average buy price)
 *   t      when the analysis ran, unix s     uw    % of priced supply underwater
 *   cf     confidence: good, partial, low    uws   % of all supply known to be underwater (a floor)
 *   kn     % of supply with a known price    walls up to 3 breakeven walls, price:% of underwater supply
 *   you    the signer's own avg buy price and balance, only if they chose to include it
 */
import type { Confidence } from '../basis/coverage.ts';
import { isAddress } from '../solana/address.ts';

export const SNAPSHOT_TAG = 'fathom/1';
export const MAX_WALLS = 3;
const CONFIDENCE: readonly Confidence[] = ['good', 'partial', 'low'];

export interface SnapshotWall {
  priceUsd: number;
  /** Share of the underwater supply in this wall, 0–100. */
  sharePct: number;
}

export interface SnapshotYou {
  avgBuyUsd: number | null;
  balance: number;
}

export interface Snapshot {
  mint: string;
  symbol: string;
  /** When the analysis ran, in unix seconds. The block time says when it was written. */
  takenAt: number;
  priceUsd: number | null;
  waterlineUsd: number | null;
  underwaterPct: number | null;
  underwaterSupplyPct: number | null;
  knownPct: number | null;
  confidence: Confidence;
  walls: SnapshotWall[];
  you: SnapshotYou | null;
}

export type Decoded = { ok: true; snapshot: Snapshot } | { ok: false; reason: string };

/** Four significant digits, no trailing zeros: 0.23120 → "0.2312", 1.2e-7 → "1.2e-7", 41.25 → "41.25". */
export function num(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '-';
  if (n === 0) return '0';
  return String(Number(n.toPrecision(4)));
}

function readNum(s: string | undefined): number | null | undefined {
  if (s === undefined) return undefined;
  if (s === '-') return null;
  if (!/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Symbols go on chain as typed by the token's creator; keep letters and digits so the memo stays one parseable line. */
export function cleanSymbol(s: string): string {
  return (
    s
      .normalize('NFKD')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(0, 12) || 'TOKEN'
  );
}

export function encodeSnapshot(s: Snapshot): string {
  const parts = [
    SNAPSHOT_TAG,
    `mint=${s.mint}`,
    `sym=${cleanSymbol(s.symbol)}`,
    `t=${Math.floor(s.takenAt)}`,
    `px=${num(s.priceUsd)}`,
    `wl=${num(s.waterlineUsd)}`,
    `uw=${num(s.underwaterPct)}`,
    `uws=${num(s.underwaterSupplyPct)}`,
    `kn=${num(s.knownPct)}`,
    `cf=${s.confidence}`,
  ];
  const walls = s.walls.slice(0, MAX_WALLS);
  if (walls.length) parts.push(`walls=${walls.map((w) => `${num(w.priceUsd)}:${num(w.sharePct)}`).join(',')}`);
  if (s.you) parts.push(`you=${num(s.you.avgBuyUsd)}:${num(s.you.balance)}`);
  return parts.join(' ');
}

/** Reads a memo back. Anything that isn't a well-formed Fathom snapshot is refused with a reason. */
export function decodeSnapshot(memo: string): Decoded {
  const words = memo.trim().split(/\s+/);
  if (words[0] !== SNAPSHOT_TAG) {
    return { ok: false, reason: words[0]?.startsWith('fathom/') ? `Snapshot version ${words[0].slice(7)} is newer than this page` : 'Not a Fathom snapshot' };
  }
  const f = new Map<string, string>();
  for (const w of words.slice(1)) {
    const eq = w.indexOf('=');
    if (eq > 0 && !f.has(w.slice(0, eq))) f.set(w.slice(0, eq), w.slice(eq + 1));
  }

  const mint = f.get('mint');
  if (!mint || !isAddress(mint)) return { ok: false, reason: 'The snapshot has no valid token address' };
  const takenAt = readNum(f.get('t'));
  if (typeof takenAt !== 'number' || takenAt <= 0) return { ok: false, reason: 'The snapshot has no time' };
  const confidence = f.get('cf') as Confidence | undefined;
  if (!confidence || !CONFIDENCE.includes(confidence)) return { ok: false, reason: 'The snapshot has no confidence level' };

  const field = (k: string): number | null => readNum(f.get(k)) ?? null;
  const walls: SnapshotWall[] = [];
  for (const pair of (f.get('walls') ?? '').split(',')) {
    const [p, s] = pair.split(':').map(readNum);
    if (typeof p === 'number' && typeof s === 'number' && walls.length < MAX_WALLS) walls.push({ priceUsd: p, sharePct: s });
  }
  let you: SnapshotYou | null = null;
  const y = f.get('you');
  if (y) {
    const [a, b] = y.split(':').map(readNum);
    if (a !== undefined && typeof b === 'number') you = { avgBuyUsd: a, balance: b };
  }

  return {
    ok: true,
    snapshot: {
      mint,
      symbol: cleanSymbol(f.get('sym') ?? ''),
      takenAt,
      priceUsd: field('px'),
      waterlineUsd: field('wl'),
      underwaterPct: field('uw'),
      underwaterSupplyPct: field('uws'),
      knownPct: field('kn'),
      confidence,
      walls,
      you,
    },
  };
}
