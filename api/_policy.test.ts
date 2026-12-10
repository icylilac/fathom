import { describe, expect, it } from 'vitest';
import { edgeTtl, isAllowed } from './_policy.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('isAllowed', () => {
  it('forwards the onchain endpoints Fathom uses', () => {
    for (const p of [
      `onchain/networks/solana/tokens/${BONK}`,
      `onchain/networks/solana/tokens/${BONK}/top_holders`,
      `onchain/networks/solana/tokens/${BONK}/top_traders`,
      `onchain/networks/solana/tokens/${BONK}/trades/range`,
      `onchain/networks/solana/tokens/${BONK}/ohlcv/day`,
      `onchain/networks/solana/tokens/${BONK}/holders_chart`,
      'onchain/pools/trending_search',
      'onchain/search/pools',
      'simple/price',
    ]) {
      expect(isAllowed(p), p).toBe(true);
    }
  });

  it('forwards up to 30 tokens at once for watchlist and portfolio prices', () => {
    const USELESS = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
    expect(isAllowed(`onchain/networks/solana/tokens/multi/${BONK},${USELESS}`)).toBe(true);
    expect(isAllowed(`onchain/networks/solana/tokens/multi/${Array(30).fill(BONK).join(',')}`)).toBe(true);
    expect(isAllowed(`onchain/networks/solana/tokens/multi/${Array(31).fill(BONK).join(',')}`)).toBe(false);
    expect(isAllowed(`onchain/networks/solana/tokens/multi/${BONK},`)).toBe(false);
    expect(isAllowed('onchain/networks/solana/tokens/multi/')).toBe(false);
  });

  it('tolerates leading and trailing slashes', () => {
    expect(isAllowed(`/onchain/networks/solana/tokens/${BONK}/info/`)).toBe(true);
  });

  it('refuses other networks, other endpoints and path tricks', () => {
    for (const p of [
      `onchain/networks/eth/tokens/${BONK}`,
      'coins/markets',
      'key',
      `onchain/networks/solana/tokens/${BONK}/../../../key`,
      `onchain/networks/solana/tokens/${BONK}/wallets`,
      'onchain/networks/solana/tokens/not-a-mint',
      '',
    ]) {
      expect(isAllowed(p), p).toBe(false);
    }
  });
});

describe('edgeTtl', () => {
  it('keeps slow data longer than live trades', () => {
    expect(edgeTtl(`onchain/networks/solana/tokens/${BONK}/holders_chart`)).toBe(3600);
    expect(edgeTtl(`onchain/networks/solana/tokens/${BONK}/top_holders`)).toBe(600);
    expect(edgeTtl(`onchain/networks/solana/tokens/${BONK}/trades`)).toBe(30);
    expect(edgeTtl(`onchain/networks/solana/tokens/${BONK}/pools`)).toBe(30);
    expect(edgeTtl('onchain/networks/solana/trending_pools')).toBe(180);
    expect(edgeTtl('onchain/pools/trending_search')).toBe(60);
  });
});
