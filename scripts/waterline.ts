/**
 * Prints the waterline, underwater share, coverage and breakeven walls for a few live tokens,
 * using the same loader and engine as the app.
 *
 *   pnpm waterline                 (USELESS, BONK and the top trending Solana token)
 *   pnpm waterline <mint> [<mint>] (specific tokens)
 *
 * Reads COINGECKO_API_KEY from .env; the key is never printed.
 */
import { loadAnalysis, type Analysis } from '../src/analysis/load.ts';
import { createClient } from '../src/cg/client.ts';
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

const DEFAULTS = ['Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'];
const SKIP = new Set(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wNEGtjjiK8hxp', ...DEFAULTS]);

async function trending(): Promise<string | null> {
  const json = await client.get<{ data: Array<{ relationships?: { base_token?: { data?: { id?: string } } } }> }>('onchain/networks/solana/trending_pools', {
    duration: '24h',
  });
  for (const p of json.data) {
    const m = p.relationships?.base_token?.data?.id?.replace(/^solana_/, '');
    if (m && !SKIP.has(m)) return m;
  }
  return null;
}

const usd = (n: number | null) => (n === null ? 'n/a' : `$${n.toPrecision(4)}`);
const pct = (n: number | null) => (n === null ? 'n/a' : `${n.toFixed(1)}%`);
const day = (ms: number | null) => (ms === null ? 'n/a' : new Date(ms).toISOString().slice(0, 16).replace('T', ' '));

function print(a: Analysis) {
  const { token, waterline: w, coverage: c, tape } = a;
  console.log(`\n${token.symbol} (${token.address})`);
  console.log(`  price        ${usd(token.priceUsd)}`);
  console.log(`  waterline    ${usd(w.priceUsd)}  (price is ${w.gap === null ? 'n/a' : `${(w.gap * 100).toFixed(0)}%`} vs the line)`);
  console.log(`  underwater   ${pct(w.underwaterPct)} of priced supply, ${pct(w.underwaterSupplyPct)} of all supply`);
  console.log(
    `  coverage     ${pct(c.knownPct)} of supply (${a.confidence}): holders ${pct(c.bySourcePct.holder)}, traders ${pct(c.bySourcePct.trader)}, tape ${pct(c.bySourcePct.tape)}; unpriced ${pct(c.unpricedPct)}`,
  );
  console.log(
    `  tape         ${tape.trades} trades ≥ $${tape.minTradeUsd} over ${tape.pages} pages, ${day(tape.oldest)} → ${day(tape.newest)} UTC${tape.truncated ? ' (page cap hit)' : ''}; ${a.unseenSellers} wallets sold unseen inventory`,
  );
  if (a.reconciled.capped || a.reconciled.scale < 1) {
    console.log(`  reconciled   ${a.reconciled.capped} positions capped at the smallest top holder, unlisted amounts scaled ×${a.reconciled.scale.toFixed(2)}`);
  }
  console.log(`  sources      top holders ${a.sources.holders ?? '404'}, top traders ${a.sources.traders ?? '404'}; ${a.calls} calls`);
  if (!a.walls.length) console.log('  walls        none');
  for (const wall of a.walls) {
    console.log(
      `  wall         ${usd(wall.priceUsd)}  +${(wall.distance * 100).toFixed(0)}%  ${(wall.share * 100).toFixed(0)}% of underwater, ${pct(wall.supplyPct)} of supply, strength ${wall.strength.toFixed(2)}, ${wall.holders} wallets`,
    );
  }
}

const args = process.argv.slice(2);
const mints = args.length ? args : [...DEFAULTS, ...[await trending()].filter((m): m is string => m !== null)];
for (const mint of mints) {
  try {
    print(await loadAnalysis(client, mint));
  } catch (err) {
    console.log(`\n${mint}: failed (${String(err).slice(0, 120)})`);
  }
}
console.log(`\n${client.calls} calls in total`);
