/**
 * Prints the Underwater Board for live trending Solana tokens, using the same loader, quick
 * budget and ranking as the app.
 *
 *   pnpm board                       (top 20 trending over 6h)
 *   pnpm board --duration 1h --limit 10
 *   pnpm board --full                (the token view's full 25-page tape instead of the quick 5)
 *   pnpm board --compare             (also reads each token on the full budget and prints how far the quick read is off)
 *   pnpm board --write               (also saves the output to docs/board-check.md)
 *
 * Reads COINGECKO_API_KEY from .env; the key is never printed.
 */
import { writeFileSync } from 'node:fs';
import { loadAnalysis } from '../src/analysis/load.ts';
import { loadBoard, readyRows } from '../src/board/load.ts';
import { boardRow, type BoardRow } from '../src/board/row.ts';
import { rankRows } from '../src/board/rank.ts';
import { boardSummary } from '../src/board/summary.ts';
import { DURATIONS, type Duration } from '../src/board/trending.ts';
import { createClient } from '../src/cg/client.ts';
import { createLimiter } from '../src/lib/limiter.ts';

const key = process.env.COINGECKO_API_KEY;
if (!key) {
  console.error('COINGECKO_API_KEY is missing. Copy .env.example to .env and add your key.');
  process.exit(1);
}

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const duration = (flag('duration') ?? '6h') as Duration;
if (!DURATIONS.includes(duration)) {
  console.error(`--duration must be one of ${DURATIONS.join(', ')}`);
  process.exit(1);
}
const limit = Number(flag('limit') ?? 20);
const full = process.argv.includes('--full');
const write = process.argv.includes('--write');
const compare = process.argv.includes('--compare');

const client = createClient({
  baseUrl: 'https://pro-api.coingecko.com/api/v3',
  headers: { 'x-cg-pro-api-key': key },
  limiter: createLimiter({ perMinute: 300, concurrency: 8 }),
  cache: false,
});

const usd = (n: number | null) => (n === null ? 'n/a' : `$${n.toPrecision(3)}`);
const pct = (n: number | null) => (n === null ? 'n/a' : n > 0 && n < 0.1 ? '<0.1%' : `${n.toFixed(1)}%`);
const signed = (r: number | null) => (r === null ? 'n/a' : `${r > 0 ? '+' : ''}${(r * 100).toFixed(0)}%`);
const pad = (s: string, n: number) => s.padEnd(n).slice(0, n);

const lines: string[] = [];
function log(line = '') {
  console.log(line);
  lines.push(line);
}

const started = Date.now();
const entries = await loadBoard(client, { duration, limit, maxPages: full ? 25 : 5 });
const rows = rankRows(readyRows(entries));
const s = boardSummary(rows);

log(`Trending over ${duration}: ${entries.length} tokens, ${rows.length} read, ${s.trusted} with partial or good coverage`);
log(
  `${s.mostlyUnderwater} of ${s.trusted} have most of their priced supply underwater; the median one trades ${signed(s.medianGap)} vs its holders' avg entry`,
);
log();
log(
  `${pad('#', 3)} ${pad('token', 12)} ${pad('price', 10)} ${pad('avg entry', 10)} ${pad('vs entry', 8)} ${pad('under', 7)} ${pad('known', 7)} ${pad('conf', 8)} ${pad('next wall', 10)} trend`,
);
rows.forEach((r, i) => {
  log(
    [
      pad(String(i + 1), 3),
      pad(r.token.symbol, 12),
      pad(usd(r.priceUsd), 10),
      pad(usd(r.waterlineUsd), 10),
      pad(signed(r.gap), 8),
      pad(pct(r.underwaterPct), 7),
      pad(pct(r.knownPct), 7),
      pad(r.confidence, 8),
      pad(r.wall ? signed(r.wall.distance) : '—', 10),
      `#${r.token.rank}`,
    ].join(' '),
  );
});
for (const e of entries) if (e.status === 'failed') log(`    ${e.token.symbol} (${e.token.mint}): failed${e.httpStatus ? ` with ${e.httpStatus}` : ''}`);
if (compare) {
  // The same tokens on the token view's full budget: how much does the quick read move the numbers?
  log();
  log(`Quick (5 pages) against full (25 pages), in percentage points of priced supply underwater:`);
  log(`${pad('token', 12)} ${pad('quick', 7)} ${pad('full', 7)} ${pad('diff', 7)} ${pad('known q/f', 14)} rank by full`);
  const full = new Map<string, BoardRow>();
  for (const r of rows) {
    try {
      full.set(r.token.mint, boardRow(r.token, await loadAnalysis(client, r.token.mint, { maxPages: 25, candles: false })));
    } catch {
      // Left out of the comparison.
    }
  }
  const byFull = rankRows([...full.values()]).map((r) => r.token.mint);
  const diffs: number[] = [];
  for (const r of rows) {
    const f = full.get(r.token.mint);
    if (!f) continue;
    const d = r.underwaterPct !== null && f.underwaterPct !== null ? r.underwaterPct - f.underwaterPct : null;
    if (d !== null) diffs.push(Math.abs(d));
    log(
      `${pad(r.token.symbol, 12)} ${pad(pct(r.underwaterPct), 7)} ${pad(pct(f.underwaterPct), 7)} ${pad(d === null ? 'n/a' : `${d > 0 ? '+' : ''}${d.toFixed(1)}`, 7)} ${pad(`${pct(r.knownPct)}/${pct(f.knownPct)}`, 14)} #${byFull.indexOf(r.token.mint) + 1}`,
    );
  }
  diffs.sort((a, b) => a - b);
  const mid = diffs.length ? diffs[diffs.length >> 1]! : null;
  log(
    `Median gap ${mid === null ? 'n/a' : `${mid.toFixed(1)} points`}, largest ${diffs.length ? `${diffs.at(-1)!.toFixed(1)} points` : 'n/a'}, over ${diffs.length} tokens`,
  );
}

log();
log(`${client.calls} calls in ${((Date.now() - started) / 1000).toFixed(0)}s, ${full ? 'full 25-page' : 'quick 5-page'} tape per token`);

if (write) {
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const report = [
    '# Board check',
    '',
    `Generated by \`pnpm board --write${full ? ' --full' : ''}${compare ? ' --compare' : ''}\` on ${stamp} UTC against the CoinGecko Analyst API: the top ${limit} trending Solana tokens over ${duration}, each read on the board's ${full ? 'full' : 'quick'} budget and ranked as the board ranks them (low coverage sinks to the bottom).`,
    '',
    '```text',
    ...lines,
    '```',
    '',
  ].join('\n');
  writeFileSync('docs/board-check.md', report);
  console.log('Wrote docs/board-check.md');
}
