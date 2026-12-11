import { describe, expect, it } from 'vitest';
import { findTarget, targetFromLinks, targetFromUrl } from './target.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL = 'So11111111111111111111111111111111111111112';
const POOL = '6oFWm7KPLfxnwMb3z5xwBoXNSPP3JJyirAPqPSiVcnsp';

describe('targetFromUrl', () => {
  it.each([
    [`https://solscan.io/token/${BONK}`, BONK],
    [`https://birdeye.so/token/${BONK}?chain=solana`, BONK],
    [`https://birdeye.so/solana/token/${BONK}`, BONK],
    [`https://pump.fun/coin/${BONK}`, BONK],
    [`https://pump.fun/${BONK}`, BONK],
    [`https://gmgn.ai/sol/token/${BONK}`, BONK],
    [`https://gmgn.ai/sol/token/ref42_${BONK}`, BONK],
    [`https://jup.ag/tokens/${BONK}`, BONK],
    [`https://jup.ag/swap/${SOL}-${BONK}`, BONK],
    [`https://jup.ag/swap/${BONK}-${USDC}`, BONK],
  ])('reads the mint from %s', (url, expected) => {
    expect(targetFromUrl(url)).toEqual({ kind: 'mint', address: expected });
  });

  it('reads a GeckoTerminal pool as a pool', () => {
    expect(targetFromUrl(`https://www.geckoterminal.com/solana/pools/${POOL}`)).toEqual({ kind: 'pool', address: POOL });
  });

  it.each([
    `https://birdeye.so/token/${BONK}?chain=ethereum`,
    `https://solscan.io/token/${USDC}`,
    `https://jup.ag/swap/${SOL}-${USDC}`,
    'https://pump.fun/board',
    'https://dexscreener.com/solana/6ofwm7kplfxnwmb3z5xwboxnspp3jjyirapqpsivcnsp',
    'https://example.com/token/x',
    'not a url',
  ])('finds nothing in %s', (url) => {
    expect(targetFromUrl(url)).toBeNull();
  });
});

describe('targetFromLinks', () => {
  it('picks the token the explorer links point at most, ignoring quote tokens', () => {
    const links = [
      `https://solscan.io/token/${USDC}`,
      `https://solscan.io/token/${USDC}`,
      `https://solscan.io/token/${USDC}`,
      `https://solscan.io/token/${BONK}`,
      `https://explorer.solana.com/address/${BONK}`,
      'https://x.com/dexscreener',
    ];
    expect(targetFromLinks(links)).toEqual({ kind: 'mint', address: BONK });
  });

  it('finds nothing without explorer links', () => {
    expect(targetFromLinks(['https://x.com', '/about'])).toBeNull();
  });
});

describe('findTarget', () => {
  it('trusts the URL first and reads links only when it has to', () => {
    let read = 0;
    const links = () => (read++, [`https://solscan.io/token/${BONK}`]);
    expect(findTarget(`https://pump.fun/coin/${BONK}`, links)).toEqual({ kind: 'mint', address: BONK });
    expect(read).toBe(0);
    expect(findTarget('https://dexscreener.com/solana/abc', links)).toEqual({ kind: 'mint', address: BONK });
    expect(read).toBe(1);
  });
});
