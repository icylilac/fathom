/**
 * Prints where a wallet stands in a token, using the same loaders and engine as the app.
 *
 *   pnpm position <mint> <wallet>                    (one pair)
 *   pnpm position <mint> <wallet> <mint> <wallet>    (several pairs)
 *   pnpm position ... --write                        (also saves the output to docs/position-check.md)
 *   pnpm position ... --rebuild                      (rebuild from RPC even when CoinGecko lists the wallet, to compare)
 *
 * Reads COINGECKO_API_KEY and, if set, SOLANA_RPC_URL from .env; neither is printed. Without
 * SOLANA_RPC_URL it uses public mainnet, which is slow for wallets with long histories.
 */
import { writeFileSync } from 'node:fs';
import { DEFAULT_RPC_URL, rpcUrl } from '../api/_rpcPolicy.ts';
import { loadAnalysis, type Analysis } from '../src/analysis/load.ts';
import { loadPosition, type WalletPosition } from '../src/analysis/position.ts';
import { whereYouStand } from '../src/basis/stand.ts';
import { createClient } from '../src/cg/client.ts';
import { createLimiter } from '../src/lib/limiter.ts';
import { isAddress } from '../src/solana/address.ts';
import { createRpc } from '../src/solana/rpc.ts';
import { basisConfidence, standNotes } from '../src/ui/standNotes.ts';

const key = process.env.COINGECKO_API_KEY;
if (!key) {
  console.error('COINGECKO_API_KEY is missing. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const write = process.argv.includes('--write');
const rebuild = process.argv.includes('--rebuild');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (args.length < 2 || args.length % 2 || !args.every(isAddress)) {
  console.error('Usage: pnpm position <mint> <wallet> [<mint> <wallet> ...] [--write]');
  process.exit(1);
}

const cg = createClient({
  baseUrl: 'https://pro-api.coingecko.com/api/v3',
  headers: { 'x-cg-pro-api-key': key },
  limiter: createLimiter({ perMinute: 300, concurrency: 4 }),
  cache: false,
});
const url = rpcUrl(process.env);
const rpc = createRpc({ url, limiter: createLimiter({ perMinute: url === DEFAULT_RPC_URL ? 150 : 600, concurrency: 2 }) });

const usd = (n: number | null | undefined) => (n === null || n === undefined ? 'n/a' : `$${Math.abs(n) >= 1 ? n.toFixed(2) : n.toPrecision(4)}`);
const pct = (n: number | null | undefined) => (n === null || n === undefined ? 'n/a' : `${n.toFixed(1)}%`);
const signed = (r: number | null | undefined) => {
  if (r === null || r === undefined) return 'n/a';
  const v = Math.round(r * 100);
  return `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v)}%`;
};
const day = (ms: number | null) => (ms === null ? 'n/a' : new Date(ms).toISOString().slice(0, 10));
const short = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

const lines: string[] = [];
function log(line: string) {
  console.log(line);
  lines.push(line);
}

function print(a: Analysis, p: WalletPosition) {
  log(`\n${a.token.symbol} · wallet ${short(p.wallet)} (${p.wallet})`);
  log(
    `  price        ${usd(a.token.priceUsd)}; holders' avg entry ${usd(a.waterline.priceUsd)}; coverage ${pct(a.coverage.knownPct)} of supply (${a.confidence})`,
  );
  const listedAs = [
    p.listed.holderRank !== null ? `top holder #${p.listed.holderRank}` : null,
    p.listed.isTrader ? 'top trader' : null,
    p.listed.tape ? 'on the tape' : null,
  ]
    .filter(Boolean)
    .join(', ');
  log(
    `  balance      ${p.balance.toLocaleString('en-US', { maximumFractionDigits: 2 })} in ${p.accounts} token account(s); listed as ${listedAs || 'nothing'}`,
  );
  if (p.history) {
    const h = p.history;
    log(
      `  history      read ${h.read} of ${h.signatures}${h.moreSignatures ? '+' : ''} transactions on ${h.accounts.length} account(s)${h.skippedAccounts ? `, ${h.skippedAccounts} skipped` : ''}; ${h.reachedStart ? 'reached the start of the position' : 'did not reach the start'}`,
    );
  }
  if (p.reconstruction) {
    const r = p.reconstruction;
    log(
      `  rebuilt      ${r.fills.length} fills; explains ${pct(r.explained * 100)} of the balance; priced by USD ${pct(r.pricedBy.usd * 100)}, SOL ${pct(r.pricedBy.sol * 100)}, market ${pct(r.pricedBy.market * 100)}; ${r.complete ? 'complete' : 'partial'}`,
    );
  }
  log(
    `  basis        ${usd(p.avgBuyUsd)} from ${p.source ?? 'no source'} (${basisConfidence(p)}); realized ${usd(p.realizedUsd)}; first buy seen ${day(p.firstBuy)}`,
  );
  if (p.source === 'rpc' && p.listed.source !== null && p.listed.avgBuyUsd !== null && p.avgBuyUsd !== null) {
    log(`  cross-check  ${p.listed.source} list says ${usd(p.listed.avgBuyUsd)}; the rebuild is ${signed(p.avgBuyUsd / p.listed.avgBuyUsd - 1)} from it`);
  }
  if (p.avgBuyUsd === null || !(p.balance > 0)) {
    log('  stand        no balance or no buy price, so no position to place');
  } else {
    const s = whereYouStand({
      wallet: p.wallet,
      amount: p.balance,
      basis: p.avgBuyUsd,
      priceUsd: a.token.priceUsd,
      positions: a.positions,
      waterlineUsd: a.waterline.priceUsd,
      walls: a.walls,
      traders: a.traders,
      candles: a.candles,
    });
    if (s.pnl) {
      log(
        `  P/L          value ${usd(s.pnl.valueUsd)}, cost ${usd(s.pnl.costUsd)}, unrealized ${usd(s.pnl.unrealizedUsd)} (${signed(s.pnl.returnPct)}); ${s.pnl.underwater ? `needs ${signed(s.pnl.toBreakeven)} to break even` : 'above water'}`,
      );
    }
    log(
      `  vs holders   bought lower than ${pct(s.rank?.boughtLowerThan)} of priced supply (${s.rank?.wallets ?? 0} wallets); ${signed(s.vsWaterline)} vs the holders' avg entry`,
    );
    const at = (l: typeof s.basisLastAt | null) =>
      l === null ? 'n/a' : l.t !== null ? `last traded there ${day(l.t * 1000)}` : l.where === 'no-chart' ? 'no chart' : `${l.where} the whole 30-day chart`;
    log(`  timing       your average: ${at(s.basisLastAt)}; the avg entry: ${at(s.waterlineLastAt)}`);
    if (s.overhead && s.pnl?.underwater) {
      log(
        `  ahead of you ${pct(s.overhead.pctOfPriced)} of priced supply (${s.overhead.wallets} wallets) breaks even first; ${s.inWay?.walls.length ?? 0} wall(s) in the way${s.inWay?.walls.length ? ` at ${s.inWay.walls.map((w) => usd(w.priceUsd)).join(', ')}` : ''}`,
      );
    }
    if (s.traders) {
      log(
        `  vs traders   top ${s.traders.count} by realized P/L: median basis ${usd(s.traders.medianBasis)} (you ${signed(s.traders.vsMedianBasis)}), median realized ${usd(s.traders.medianRealizedUsd)}; ${pct(s.traders.paidMorePct)} paid more than you`,
      );
    } else {
      log('  vs traders   no top traders for this token');
    }
    for (const n of standNotes(p, s, a.coverage.knownPct).slice(0, -1)) log(`  note         ${n}`);
  }
  log(`  calls        ${p.calls.rpc} RPC, ${p.calls.cg} CoinGecko for the wallet (plus ${a.calls} for the token)`);
}

const analyses = new Map<string, Analysis>();
for (let i = 0; i < args.length; i += 2) {
  const [mint, wallet] = [args[i]!, args[i + 1]!];
  try {
    // One analysis per token, shared by every wallet checked against it.
    const a = analyses.get(mint) ?? (await loadAnalysis(cg, mint));
    analyses.set(mint, a);
    print(a, await loadPosition(rpc, cg, a, wallet, { rebuild }));
  } catch (err) {
    log(`\n${mint} / ${wallet}: failed (${String(err).slice(0, 160)})`);
  }
}
log(`\n${cg.calls} CoinGecko calls and ${rpc.calls} RPC calls in total`);

if (write) {
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const report = [
    '# Position check',
    '',
    `Generated by \`pnpm position --write\` on ${stamp} UTC against the CoinGecko Analyst API and ${url === DEFAULT_RPC_URL ? 'the public Solana mainnet RPC' : 'a private Solana RPC'}, with the app's defaults: the token analysis as in the [avg entry check](waterline-check.md), and at most 40 transactions read per wallet.`,
    '',
    'Wallets were picked from each token’s public top-holder list or trade tape. They are shown by address only.',
    '',
    '```text',
    ...lines.join('\n').trim().split('\n'),
    '```',
    '',
  ].join('\n');
  writeFileSync('docs/position-check.md', report);
  console.log('Wrote docs/position-check.md');
}
