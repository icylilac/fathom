/**
 * What kind of pool each dex runs, and the fee a swap pays there.
 *
 * CoinGecko does not send fees. Some pool names carry the fee tier ("Bonk / SOL 0.25%"); for the
 * rest we use the dex's usual fee and say it is assumed. Meteora DLMM and some launchpads charge
 * dynamic fees that can be much higher in volatile minutes, so an assumed fee is a floor.
 */
import type { Pool } from '../cg/types.ts';

/**
 * - `constant-product`: x·y=k across the whole price range (Raydium AMM and CPMM, PumpSwap, DAMM).
 * - `concentrated`: liquidity in price ranges (Orca Whirlpool, Raydium CLMM).
 * - `bins`: liquidity in discrete price bins (Meteora DLMM).
 * - `market-maker`: prop AMMs quoting from an oracle (ZeroFi, SolFi, HumidiFi…); depth is whatever the maker shows.
 * - `launchpad`: bonding curves and launchpad pools (pump.fun, letsbonk.fun…).
 */
export type PoolKind = 'constant-product' | 'concentrated' | 'bins' | 'market-maker' | 'launchpad' | 'unknown';

export interface FeeInfo {
  kind: PoolKind;
  /** Fee as a fraction of the input, e.g. 0.0025. */
  fee: number;
  /** True when the fee came from the pool's own name rather than the dex's usual fee. */
  known: boolean;
}

const DEX: Record<string, { kind: PoolKind; fee: number }> = {
  raydium: { kind: 'constant-product', fee: 0.0025 },
  'raydium-cp': { kind: 'constant-product', fee: 0.0025 },
  'raydium-cpmm': { kind: 'constant-product', fee: 0.0025 },
  'raydium-clmm': { kind: 'concentrated', fee: 0.0025 },
  'raydium-launchlab': { kind: 'launchpad', fee: 0.01 },
  orca: { kind: 'concentrated', fee: 0.003 },
  meteora: { kind: 'bins', fee: 0.003 },
  'meteora-dlmm': { kind: 'bins', fee: 0.003 },
  'meteora-damm': { kind: 'constant-product', fee: 0.0025 },
  'meteora-damm-v2': { kind: 'constant-product', fee: 0.0025 },
  'meteora-dbc': { kind: 'launchpad', fee: 0.01 },
  pumpswap: { kind: 'constant-product', fee: 0.003 },
  'pump-fun': { kind: 'launchpad', fee: 0.0125 },
  'letsbonk-fun': { kind: 'launchpad', fee: 0.01 },
  stonkfun: { kind: 'launchpad', fee: 0.01 },
  moonshot: { kind: 'launchpad', fee: 0.01 },
  zerofi: { kind: 'market-maker', fee: 0 },
  solfi: { kind: 'market-maker', fee: 0 },
  humidifi: { kind: 'market-maker', fee: 0 },
  tessera: { kind: 'market-maker', fee: 0 },
  goonfi: { kind: 'market-maker', fee: 0 },
  obric: { kind: 'market-maker', fee: 0 },
  hadron: { kind: 'market-maker', fee: 0 },
  scorch: { kind: 'market-maker', fee: 0 },
};

/** Fee for a dex nobody told us about: a common AMM tier, flagged as assumed. */
export const DEFAULT_FEE = 0.003;

/** The fee tier at the end of a pool name: "Bonk / SOL 0.25%" -> 0.0025. */
export function feeFromName(name: string): number | null {
  const m = /(\d+(?:\.\d+)?)\s*%\s*$/.exec(name.trim());
  if (!m) return null;
  const f = Number(m[1]) / 100;
  return Number.isFinite(f) && f >= 0 && f < 0.2 ? f : null;
}

export function poolFee(pool: Pick<Pool, 'dex' | 'name'>): FeeInfo {
  const d = DEX[pool.dex];
  const named = feeFromName(pool.name);
  return { kind: d?.kind ?? 'unknown', fee: named ?? d?.fee ?? DEFAULT_FEE, known: named !== null };
}
