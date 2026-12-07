/**
 * Snapshots from the terminal, with the same code the app uses.
 *
 *   pnpm snapshot <mint>                      print the memo a snapshot of this token would write
 *   pnpm snapshot --verify <signature>        read a snapshot back from mainnet, with the verify page's checks
 *   pnpm snapshot <mint> --devnet             write a real snapshot to devnet with a throwaway key,
 *                                             then read it back (airdrops devnet SOL if needed)
 *   pnpm snapshot --verify <signature> --devnet
 *
 * The devnet key lives in .scratch/devnet-key.json (ignored by git) and is only ever funded with
 * devnet SOL from the faucet. Reads COINGECKO_API_KEY from .env for the analysis; it isn't printed.
 */
import { createPrivateKey, createPublicKey, randomBytes, sign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_RPC_URL, rpcUrl } from '../api/_rpcPolicy.ts';
import { loadAnalysis } from '../src/analysis/load.ts';
import { createClient } from '../src/cg/client.ts';
import { createLimiter } from '../src/lib/limiter.ts';
import { buildSnapshot } from '../src/snapshot/build.ts';
import { encodeSnapshot } from '../src/snapshot/payload.ts';
import { readSnapshot, type ReadResult } from '../src/snapshot/read.ts';
import { verifySnapshot } from '../src/snapshot/verify.ts';
import { writeSnapshot } from '../src/snapshot/write.ts';
import { decodeBase58, encodeBase58, isAddress } from '../src/solana/address.ts';
import { createRpc } from '../src/solana/rpc.ts';
import { sinceLines, verifyChecks } from '../src/ui/verifyView.ts';

const DEVNET_URL = 'https://api.devnet.solana.com';
const KEY_FILE = '.scratch/devnet-key.json';

const devnet = process.argv.includes('--devnet');
const verifyAt = process.argv.indexOf('--verify');
const args = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--verify');

const url = devnet ? DEVNET_URL : rpcUrl(process.env);
const rpc = createRpc({ url, limiter: createLimiter({ perMinute: url === DEFAULT_RPC_URL || devnet ? 100 : 600, concurrency: 1 }) });

const key = process.env.COINGECKO_API_KEY;
const cg = key
  ? createClient({
      baseUrl: 'https://pro-api.coingecko.com/api/v3',
      headers: { 'x-cg-pro-api-key': key },
      limiter: createLimiter({ perMinute: 300, concurrency: 4 }),
      cache: false,
    })
  : null;

function report(sig: string, r: ReadResult) {
  console.log(`\nsignature  ${sig}`);
  if (r.status !== 'found') {
    console.log(`status     ${r.status}${r.status === 'not-snapshot' ? `: ${r.reason}` : ''}`);
    if (r.status === 'not-snapshot' && r.memo) console.log(`memo       ${r.memo}`);
    return;
  }
  const s = r.snapshot;
  console.log(`signer     ${r.signer}`);
  console.log(`recorded   ${r.blockTime ? new Date(r.blockTime * 1000).toISOString() : 'n/a'} (slot ${r.slot})`);
  console.log(`taken      ${new Date(s.takenAt * 1000).toISOString()}`);
  console.log(`token      ${s.symbol} ${s.mint}`);
  console.log(
    `numbers    price ${s.priceUsd}, waterline ${s.waterlineUsd}, underwater ${s.underwaterPct}% (${s.underwaterSupplyPct}% of supply), known ${s.knownPct}%, ${s.confidence}`,
  );
  console.log(`walls      ${s.walls.map((w) => `${w.priceUsd} (${w.sharePct}%)`).join(', ') || 'none'}`);
  if (s.you) console.log(`you        avg ${s.you.avgBuyUsd}, balance ${s.you.balance}`);
}

async function verify(sig: string) {
  // A fresh transaction can take a few seconds to show up in getTransaction.
  let r: ReadResult = { status: 'missing' };
  for (let i = 0; i < 10; i++) {
    r = await readSnapshot(rpc, sig);
    if (r.status !== 'missing') break;
    await new Promise((res) => setTimeout(res, 2000));
  }
  report(sig, r);
  if (r.status !== 'found') return;
  if (!cg) return console.log('\n(no COINGECKO_API_KEY, so the price checks were skipped)');
  const v = await verifySnapshot(rpc, cg, sig);
  if (v.status !== 'found') return;
  console.log('\nchecks');
  for (const c of verifyChecks(v)) console.log(`  ${{ good: '✓', warn: '!', bad: '✕', info: 'i' }[c.tone]} ${c.title}: ${c.body}`);
  console.log('\nsince then');
  for (const l of sinceLines(v)) console.log(`  ${l}`);
}

/** A throwaway ed25519 key, kept as a 32-byte seed so it can be reused between runs. */
function devnetKey() {
  if (!existsSync(KEY_FILE)) {
    mkdirSync('.scratch', { recursive: true });
    writeFileSync(KEY_FILE, JSON.stringify([...randomBytes(32)]));
  }
  const seed = Buffer.from(JSON.parse(readFileSync(KEY_FILE, 'utf8')) as number[]);
  // PKCS#8 wrapper for a raw ed25519 seed.
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' });
  const x = createPublicKey(key).export({ format: 'jwk' }).x!;
  return { key, address: encodeBase58(Buffer.from(x, 'base64url')) };
}

async function fund(address: string) {
  const balance = await rpc.call<{ value: number }>('getBalance', [address, { commitment: 'confirmed' }]);
  if (balance.value >= 5_000_000) return;
  console.log(`airdropping 1 devnet SOL to ${address}…`);
  let sig: string;
  try {
    sig = await rpc.call<string>('requestAirdrop', [address, 1_000_000_000]);
  } catch {
    console.error(`
The devnet RPC faucet is closed. Fund ${address} with devnet SOL at https://faucet.solana.com and run this again.`);
    process.exit(1);
  }
  for (let i = 0; i < 30; i++) {
    const { value } = await rpc.call<{ value: ({ confirmationStatus?: string } | null)[] }>('getSignatureStatuses', [[sig]]);
    if (value[0]?.confirmationStatus === 'confirmed' || value[0]?.confirmationStatus === 'finalized') return;
    await new Promise((res) => setTimeout(res, 1000));
  }
  throw new Error('Airdrop did not confirm. The devnet faucet may be rate-limiting; try https://faucet.solana.com');
}

if (verifyAt >= 0) {
  const sig = process.argv[verifyAt + 1];
  if (!sig || decodeBase58(sig)?.length !== 64) {
    console.error('Usage: pnpm snapshot --verify <signature> [--devnet]');
    process.exit(1);
  }
  await verify(sig);
} else {
  const mint = args[0];
  if (!mint || !isAddress(mint)) {
    console.error('Usage: pnpm snapshot <mint> [--devnet]   or   pnpm snapshot --verify <signature> [--devnet]');
    process.exit(1);
  }
  if (!cg) {
    console.error('COINGECKO_API_KEY is missing. Copy .env.example to .env and add your key.');
    process.exit(1);
  }
  const a = await loadAnalysis(cg, mint);
  const snapshot = buildSnapshot(a);
  const memo = encodeSnapshot(snapshot);
  console.log(`memo (${new TextEncoder().encode(memo).length} bytes)\n${memo}`);

  if (devnet) {
    const { key: signer, address } = devnetKey();
    await fund(address);
    const send = async (tx: Uint8Array) => {
      // Sign the message (everything after the one empty signature slot) and drop the signature in.
      const signature = sign(null, tx.slice(65), signer);
      const signed = Uint8Array.from(tx);
      signed.set(signature, 1);
      const sig = await rpc.call<string>('sendTransaction', [Buffer.from(signed).toString('base64'), { encoding: 'base64' }]);
      return decodeBase58(sig)!;
    };
    const written = await writeSnapshot(rpc, address, snapshot, send);
    console.log(`\nwritten to devnet: ${written.signature} (${written.confirmed ? 'confirmed' : 'not confirmed yet'})`);
    console.log(`explorer: https://explorer.solana.com/tx/${written.signature}?cluster=devnet`);
    await verify(written.signature);
  }
}
