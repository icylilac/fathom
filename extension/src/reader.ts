/**
 * The worker's reading: turns a page's target into a readout, using the board's quick read
 * (no candles, five tape pages: about 8 CoinGecko calls a token) through fathomsolana.xyz's
 * proxy, so the extension never holds an API key.
 */
import { loadAnalysis } from '../../src/analysis/load.ts';
import { QUICK } from '../../src/board/load.ts';
import { MINT_RE } from '../../src/cg/coverage.ts';
import type { CgClient } from '../../src/cg/client.ts';
import type { ReadResponse } from './messages.ts';
import { readout, type Readout } from './readout.ts';
import { Reads } from './reads.ts';
import type { Target } from './target.ts';

/** The base token of a pool, from CoinGecko's pool answer ("solana_<mint>"). */
export function baseMintOf(poolJson: unknown): string | null {
  const id = (poolJson as { data?: { relationships?: { base_token?: { data?: { id?: unknown } } } } })?.data?.relationships?.base_token?.data?.id;
  if (typeof id !== 'string') return null;
  const mint = id.replace(/^solana_/, '');
  return MINT_RE.test(mint) ? mint : null;
}

export function createReader(client: CgClient, now: () => number = Date.now) {
  const reads = new Reads<Readout>(now);
  const pools = new Map<string, string>();

  async function mintFor(target: Target): Promise<string> {
    if (target.kind === 'mint') return target.address;
    const known = pools.get(target.address);
    if (known) return known;
    const mint = baseMintOf(await client.get(`onchain/networks/solana/pools/${target.address}`));
    if (!mint) throw Object.assign(new Error('That pool has no base token'), { status: 404 });
    pools.set(target.address, mint);
    return mint;
  }

  return async function read(target: Target): Promise<ReadResponse> {
    try {
      const mint = await mintFor(target);
      const r = await reads.get(mint, async () => readout(await loadAnalysis(client, mint, { maxPages: QUICK.maxPages, candles: QUICK.candles }), now()));
      return { ok: true, readout: r };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err), status: (err as { status?: number }).status ?? null };
    }
  };
}
