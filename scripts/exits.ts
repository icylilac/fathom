/**
 * Prints the cheapest way out of (or into) a token at a few sizes, using the same loader and
 * engine as the app.
 *
 *   pnpm exits                         (USELESS and BONK, selling $100, $1k, $10k and $100k)
 *   pnpm exits <mint> [<mint>]         (specific tokens)
 *   pnpm exits ... --size 500,5000     (other sizes, in USD)
 *   pnpm exits ... --buy               (buying instead of selling)
 *   pnpm exits ... --jupiter           (also ask Jupiter's public quote API for a real route, to check the estimate)
 *   pnpm exits ... --write             (also saves the output to docs/exit-check.md)
 *
 * Reads COINGECKO_API_KEY from .env; the key is never printed. Jupiter needs no key.
 */
import { writeFileSync } from 'node:fs';
import { loadPools } from '../src/analysis/pools.ts';
import { createClient } from '../src/cg/client.ts';
import { parseToken } from '../src/cg/parse.ts';
import type { TokenMarket } from '../src/cg/types.ts';
import { planExit, type ExitPlan } from '../src/exit/plan.ts';
import type { Side } from '../src/exit/quote.ts';
import { createLimiter } from '../src/lib/limiter.ts';

const key = process.env.COINGECKO_API_KEY;
if (!key) {
  console.error('COINGECKO_API_KEY is missing. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const sizeArg = argv[argv.indexOf('--size') + 1];
const SIZES =
  argv.includes('--size') && sizeArg
    ? sizeArg
        .split(',')
        .map(Number)
        .filter((n) => n > 0)
    : [100, 1_000, 10_000, 100_000];
const side: Side = flag('buy') ? 'buy' : 'sell';
const jupiter = flag('jupiter');
const write = flag('write');
const DEFAULTS = ['Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk', 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'];
const mints = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--size');

const cg = createClient({
  baseUrl: 'https://pro-api.coingecko.com/api/v3',
  headers: { 'x-cg-pro-api-key': key },
  limiter: createLimiter({ perMinute: 300, concurrency: 4 }),
  cache: false,
});

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL = 'So11111111111111111111111111111111111111112';

const usd = (n: number | null | undefined) =>
  n === null || n === undefined ? 'n/a' : `$${Math.abs(n) >= 1 ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : n.toPrecision(4)}`;
const signed = (r: number | null | undefined, digits = 2) => {
  if (r === null || r === undefined) return 'n/a';
  const v = r * 100;
  return `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v).toFixed(digits)}%`;
};
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

const lines: string[] = [];
function log(line: string) {
  console.log(line);
  lines.push(line);
}

interface JupQuote {
  outAmount?: string;
  routePlan?: Array<{ swapInfo?: { label?: string }; percent?: number }>;
}

/**
 * Jupiter's quote for the same trade, in USD, through `quote` (USDC or SOL; SOL is valued at
 * `solUsd`). Sells go into the quote token; buys spend it.
 */
async function jupiterOut(
  token: TokenMarket,
  sizeUsd: number,
  ref: number,
  direct: boolean,
  quote: { mint: string; decimals: number; usd: number },
): Promise<{ outUsd: number; route: string } | null> {
  const units = (n: number, d: number) => BigInt(Math.floor(n * 10 ** d)).toString();
  const q = new URLSearchParams(
    side === 'sell'
      ? { inputMint: token.address, outputMint: quote.mint, amount: units(sizeUsd / ref, token.decimals) }
      : { inputMint: quote.mint, outputMint: token.address, amount: units(sizeUsd / quote.usd, quote.decimals) },
  );
  q.set('slippageBps', '100');
  if (direct) q.set('onlyDirectRoutes', 'true');
  const res = await fetch(`https://lite-api.jup.ag/swap/v1/quote?${q}`);
  if (!res.ok) return null;
  const j = (await res.json()) as JupQuote;
  if (!j.outAmount) return null;
  const out = Number(j.outAmount);
  const outUsd = side === 'sell' ? (out / 10 ** quote.decimals) * quote.usd : (out / 10 ** token.decimals) * ref;
  const route = (j.routePlan ?? []).map((r) => `${r.swapInfo?.label ?? '?'}${r.percent !== 100 ? ` ${r.percent}%` : ''}`).join(' + ');
  return { outUsd, route: `${route} via ${quote.mint === SOL ? 'SOL' : 'USDC'}` };
}

/** The better of two quotes, or whichever exists. */
function better<T extends { outUsd: number }>(a: T | null, b: T | null): T | null {
  if (!a || !b) return a ?? b;
  return a.outUsd >= b.outUsd ? a : b;
}

function printPlan(plan: ExitPlan) {
  const b = plan.best;
  const s = plan.split;
  log(
    `  ${usd(plan.sizeUsd).padStart(9)}  best ${b ? `${b.pool.dexName} ${b.pool.pair.symbol} (${short(b.pool.address)})` : 'none'}: ${usd(b?.outUsd)} out, cost ${signed(b?.cost)} (price ${signed(b?.vsMarket)}, fee ${signed(b?.fee.fee)}, impact ${signed(b?.impact)})`,
  );
  if (s && s.legs.length > 1) {
    log(
      `             split ${s.legs.map((l) => `${Math.round(l.share * 100)}% ${l.pool.dexName} ${l.pool.pair.symbol}`).join(' + ')}: ${usd(s.outUsd)} out, cost ${signed(s.cost)}, ${usd(s.gainUsd)} more than the best pool`,
    );
  }
}

async function check(mint: string) {
  const [tokenJson, pools] = await Promise.all([cg.get(`onchain/networks/solana/tokens/${mint}`), loadPools(cg, mint)]);
  const token = parseToken(tokenJson);
  const first = planExit(pools, side, SIZES[0]!, token.priceUsd);
  // SOL's USD price as CoinGecko gives it on the token's own SOL pools, to value SOL-side quotes.
  const solUsd = pools.find((p) => p.pair.address === SOL && (p.pair.priceUsd ?? 0) > 0)?.pair.priceUsd ?? null;
  log(`\n${token.symbol} (${mint})`);
  if (!first) {
    log('  no price, so nothing to compare');
    return;
  }
  log(
    `  market ${usd(first.referenceUsd)}; ${pools.length} pools, ${first.ranked.length} direct and priced; ${usd(first.directReserveUsd)} of reserves in direct pools`,
  );
  log(`  ${side === 'sell' ? 'selling' : 'buying'}; pools by reserves:`);
  for (const q of [...first.ranked, ...first.excluded].sort((a, b) => (b.pool.reserveUsd ?? 0) - (a.pool.reserveUsd ?? 0)).slice(0, 10)) {
    log(
      `    ${`${q.pool.dexName} ${q.pool.pair.symbol}`.padEnd(26)} ${usd(q.pool.reserveUsd).padStart(12)} reserves  price ${signed(q.vsMarket).padStart(7)}  fee ${(q.fee.fee * 100).toFixed(2)}%${q.fee.known ? '' : '*'}  2% depth ${usd(q.depth2Usd).padStart(10)}${q.flags.length ? `  [${q.flags.join(', ')}]` : ''}`,
    );
  }
  log('  (* fee assumed from the dex, not given by CoinGecko)');
  for (const size of SIZES) {
    const plan = planExit(pools, side, size, token.priceUsd)!;
    printPlan(plan);
    if (jupiter) {
      const usdc = { mint: USDC, decimals: 6, usd: 1 };
      const sol = solUsd ? { mint: SOL, decimals: 9, usd: solUsd } : null;
      const ask = (direct: boolean, quote: typeof usdc | null) => (quote ? jupiterOut(token, size, plan.referenceUsd, direct, quote).catch(() => null) : null);
      const [all, directUsdc, directSol] = await Promise.all([ask(false, usdc), ask(true, usdc), ask(true, sol)]);
      const direct = better(directUsdc, directSol);
      const ours = plan.split?.outUsd ?? plan.best?.outUsd ?? null;
      const vs = (j: { outUsd: number } | null, mine: number | null | undefined) => (j && mine ? signed(mine / j.outUsd - 1) : 'n/a');
      log(
        `             jupiter direct ${usd(direct?.outUsd)} (${direct?.route ?? 'no route'}); Fathom's best pool is ${vs(direct, plan.best?.outUsd)} from it`,
      );
      log(`             jupiter any route ${usd(all?.outUsd)} (${all?.route ?? 'no route'}); Fathom's split is ${vs(all, ours)} from it`);
    }
  }
}

for (const mint of mints.length ? mints : DEFAULTS) {
  try {
    await check(mint);
  } catch (err) {
    log(`\n${mint}: failed (${String(err).slice(0, 160)})`);
  }
}
log(`\n${cg.calls} CoinGecko calls in total`);

if (write) {
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const report = [
    '# Exit check',
    '',
    `Generated by \`pnpm exits${jupiter ? ' --jupiter' : ''} --write\` on ${stamp} UTC against the CoinGecko Analyst API${jupiter ? ` and Jupiter's public quote API (lite-api.jup.ag, quoted into USDC with 1% slippage)` : ''}.`,
    '',
    'Sizes are in USD at CoinGecko\'s token price. "Cost" is what the trade loses against trading the whole size at that price for free: the pool\'s price gap, its fee and its price impact. See [exit-model.md](exit-model.md) for how each pool is estimated.',
    '',
    '```text',
    ...lines.join('\n').trim().split('\n'),
    '```',
    '',
  ].join('\n');
  writeFileSync('docs/exit-check.md', report);
  console.log('Wrote docs/exit-check.md');
}
