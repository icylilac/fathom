import { describe, expect, it } from 'vitest';
import { DEFAULT_FEE, feeFromName, poolFee } from './fees.ts';

describe('feeFromName', () => {
  it('reads the fee tier at the end of a pool name', () => {
    expect(feeFromName('Bonk / SOL 0.25%')).toBe(0.0025);
    expect(feeFromName('WIF / USDC 1%')).toBe(0.01);
    expect(feeFromName('X / SOL 0.01 %')).toBeCloseTo(0.0001, 10);
  });

  it('ignores names without a tier, or with a silly one', () => {
    expect(feeFromName('Bonk / SOL')).toBeNull();
    expect(feeFromName('50% OFF / SOL')).toBeNull();
    expect(feeFromName('X / SOL 40%')).toBeNull();
  });
});

describe('poolFee', () => {
  it('prefers the tier in the name and marks it known', () => {
    expect(poolFee({ dex: 'raydium-clmm', name: 'Bonk / SOL 0.04%' })).toEqual({ kind: 'concentrated', fee: 0.0004, known: true });
  });

  it("falls back to the dex's usual fee, marked assumed", () => {
    expect(poolFee({ dex: 'raydium', name: 'Bonk / SOL' })).toEqual({ kind: 'constant-product', fee: 0.0025, known: false });
    expect(poolFee({ dex: 'meteora', name: 'Bonk / USDC' }).kind).toBe('bins');
    expect(poolFee({ dex: 'zerofi', name: 'Bonk / USDC' })).toEqual({ kind: 'market-maker', fee: 0, known: false });
    expect(poolFee({ dex: 'letsbonk-fun', name: 'Blep / Bonk' }).kind).toBe('launchpad');
  });

  it('treats an unknown dex as an unknown pool with a common fee', () => {
    expect(poolFee({ dex: 'brand-new-dex', name: 'A / B' })).toEqual({ kind: 'unknown', fee: DEFAULT_FEE, known: false });
  });
});
