import { describe, expect, it } from 'vitest';
import { outsideLinks, tokenFacts } from './tokenFacts.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('tokenFacts', () => {
  it('shows market cap, liquidity and volume', () => {
    expect(tokenFacts({ marketCapUsd: 1.5e9, fdvUsd: 2e9, liquidityUsd: 3.2e6, volume24hUsd: 45_000 }).map((f) => [f.label, f.value])).toEqual([
      ['Market cap', '$1.5B'],
      ['Liquidity', '$3.2M'],
      ['Volume 24h', '$45K'],
    ]);
  });

  it('falls back to FDV, says so, and leaves unknowns out', () => {
    const facts = tokenFacts({ marketCapUsd: null, fdvUsd: 9e6, liquidityUsd: null, volume24hUsd: 0 });
    expect(facts.map((f) => f.label)).toEqual(['FDV']);
    expect(facts[0]!.title).toMatch(/no circulating supply/);
    expect(tokenFacts({ marketCapUsd: 0, fdvUsd: null, liquidityUsd: null, volume24hUsd: null })).toEqual([]);
  });
});

describe('outsideLinks', () => {
  it('links the token on an explorer and on CoinGecko’s onchain pages', () => {
    expect(outsideLinks(BONK).map((l) => l.href)).toEqual([`https://solscan.io/token/${BONK}`, `https://www.geckoterminal.com/solana/tokens/${BONK}`]);
  });
});
