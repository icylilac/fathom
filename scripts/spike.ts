/**
 * Day 1 endpoint check: runs every endpoint Fathom depends on against a handful of
 * Solana tokens and writes docs/spike-report.md with status, latency, and how much of the
 * cost-basis data is actually present (the Beta endpoints can return nulls).
 *
 *   pnpm spike            (reads COINGECKO_API_KEY from .env; the key is never printed)
 */
import { writeFileSync } from 'node:fs';
import { createClient } from '../src/cg/client.ts';
import { parseHoldersChart, parseOhlcv, parseTopHolders, parseTopTraders, parseToken } from '../src/cg/parse.ts';
import { fetchTape } from '../src/cg/trades.ts';
import { createLimiter } from '../src/lib/limiter.ts';

const key = process.env.COINGECKO_API_KEY;
if (!key) {
  console.error('COINGECKO_API_KEY is missing. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const client = createClient({
  baseUrl: 'https://pro-api.coingecko.com/api/v3',
  headers: { 'x-cg-pro-api-key': key },
  limiter: createLimiter({ perMinute: 300, concurrency: 4 }),
  cache: false,
});

const NET = 'onchain/networks/solana';
const FIXED = [
  { label: 'old, large (pre-Sep-2023)', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { label: 'recent, liquid', mint: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk' },
];
const SKIP = new Set([
  'So11111111111111111111111111111111111111112',
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY4ZQNJbpFm3XmCV',
]);

interface Row {
  token: string;
  endpoint: string;
  status: string;
  ms: number;
  note: string;
}
const rows: Row[] = [];

async function probe<T>(token: string, endpoint: string, run: () => Promise<T>, note: (v: T) => string): Promise<T | null> {
  const t0 = performance.now();
  try {
    const v = await run();
    rows.push({ token, endpoint, status: '200', ms: Math.round(performance.now() - t0), note: note(v) });
    return v;
  } catch (err) {
    const status = (err as { status?: number }).status;
    rows.push({
      token,
      endpoint,
      status: String(status ?? 'error'),
      ms: Math.round(performance.now() - t0),
      note: status === 404 ? 'not available for this token' : String(err).slice(0, 80),
    });
    return null;
  }
}

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(0)}%` : 'n/a');

async function pickTokens() {
  const json = await client.get<{ data: Array<{ relationships?: { base_token?: { data?: { id?: string } } } }> }>(`${NET}/trending_pools`, { duration: '24h' });
  const fresh = json.data
    .map((p) => p.relationships?.base_token?.data?.id?.replace(/^solana_/, ''))
    .filter((m): m is string => Boolean(m) && !SKIP.has(m!) && !FIXED.some((f) => f.mint === m));
  const unique = [...new Set(fresh)].slice(0, 3);
  return [...FIXED, ...unique.map((mint, i) => ({ label: `trending #${i + 1}`, mint }))];
}

const tokens = await pickTokens();
const summary: string[] = [];
const now = Math.floor(Date.now() / 1000);

for (const { label, mint } of tokens) {
  const before = client.calls;
  const token = await probe(
    mint,
    'token',
    () => client.get(`${NET}/tokens/${mint}`),
    (j) => parseToken(j).symbol,
  );
  const symbol = token ? parseToken(token).symbol : mint.slice(0, 6);
  const tag = `${symbol} (${label})`;

  const holders = await probe(
    tag,
    'top_holders (40, pnl)',
    () => client.get(`${NET}/tokens/${mint}/top_holders`, { holders: 40, include_pnl_details: true }),
    (j) => {
      const h = parseTopHolders(j);
      const known = h.filter((x) => x.avgBuyUsd !== null);
      const supply = h.reduce((s, x) => s + x.pct, 0);
      const knownSupply = known.reduce((s, x) => s + x.pct, 0);
      return `${h.length} holders, buy price known for ${pct(known.length, h.length)}; top-40 hold ${supply.toFixed(1)}% of supply, ${knownSupply.toFixed(1)}% with a known basis`;
    },
  );
  const traders = await probe(
    tag,
    'top_traders (50)',
    () => client.get(`${NET}/tokens/${mint}/top_traders`, { traders: 50 }),
    (j) => {
      const t = parseTopTraders(j);
      return `${t.length} traders, buy price known for ${pct(t.filter((x) => x.avgBuyUsd !== null).length, t.length)}, balance known for ${pct(t.filter((x) => x.balance !== null).length, t.length)}`;
    },
  );
  await probe(
    tag,
    'holders_chart (30d)',
    () => client.get(`${NET}/tokens/${mint}/holders_chart`, { days: 30 }),
    (j) => `${parseHoldersChart(j).length} points`,
  );
  await probe(
    tag,
    'ohlcv/day (30)',
    () => client.get(`${NET}/tokens/${mint}/ohlcv/day`, { limit: 30 }),
    (j) => `${parseOhlcv(j).length} candles`,
  );
  const tape = await probe(
    tag,
    'trades/range (24h, ≤5 pages)',
    () => fetchTape(client, mint, { from: now - 86400, to: now, maxPages: 5 }),
    (t) => {
      const wallets = new Set(t.trades.map((x) => x.wallet)).size;
      return `${t.trades.length} trades over ${t.pages} pages from ${wallets} wallets${t.truncated ? ', more pages left' : ''}`;
    },
  );
  summary.push(
    `| ${tag} | ${holders ? 'yes' : 'no'} | ${traders ? 'yes' : 'no'} | ${tape ? `${tape.trades.length}${tape.truncated ? '+' : ''}` : 'no'} | ${client.calls - before} |`,
  );
}

await probe(
  'global',
  'onchain/pools/trending_search',
  () => client.get('onchain/pools/trending_search'),
  (j) => {
    const data = (j as { data: Array<{ id: string }> }).data;
    return `${data.length} pools, ${data.filter((p) => p.id.startsWith('solana_')).length} on Solana`;
  },
);

const report = `# Day 1 endpoint check

Generated by \`pnpm spike\` on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC against the CoinGecko Analyst API.
${client.calls} calls in total. Tokens: two fixed (an old one and a recent one) plus the top trending Solana tokens at run time.

## Summary

| Token | Top holders | Top traders | Trades (24h) | Calls |
|---|---|---|---|---|
${summary.join('\n')}

## Every call

| Token | Endpoint | Status | ms | What came back |
|---|---|---|---|---|
${rows.map((r) => `| ${r.token} | ${r.endpoint} | ${r.status} | ${r.ms} | ${r.note} |`).join('\n')}
`;

writeFileSync('docs/spike-report.md', report);
console.log(`Wrote docs/spike-report.md (${client.calls} calls)`);
