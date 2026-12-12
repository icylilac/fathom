/**
 * What the home page shows, as data: the trending strip, the tokens to try, and the feature tiles.
 * Pure, so the picks and the copy are tested without a browser.
 */
import type { TrendingToken } from '../board/trending.ts';
import { BOARD_PATH } from '../ui/boardUrl.ts';
import { EXTENSION_PATH } from '../ui/extensionUrl.ts';
import { PORTFOLIO_PATH } from '../ui/portfolioUrl.ts';

/** Tokens in the trending strip. */
export const TRENDING_SHOWN = 6;

/** Well-known tokens to try, for a first visit with nothing typed. */
export const TRY: readonly { symbol: string; name: string; mint: string }[] = [
  { symbol: 'BONK', name: 'Bonk', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
  { symbol: 'JUP', name: 'Jupiter', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN' },
  { symbol: 'WIF', name: 'dogwifhat', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm' },
  { symbol: 'USELESS', name: 'Useless Coin', mint: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk' },
];

/** The trending strip: the top few, skipping tokens with no price (nothing to show yet). */
export function trendingStrip(list: readonly TrendingToken[], n = TRENDING_SHOWN): TrendingToken[] {
  return list.filter((t) => t.priceUsd !== null).slice(0, n);
}

/** The biggest 24-hour move among the strip, for its headline; null when nothing moved or nothing's known. */
export function biggestMove(list: readonly TrendingToken[]): TrendingToken | null {
  let best: TrendingToken | null = null;
  for (const t of list) {
    if (t.change.h24 === null) continue;
    if (!best || Math.abs(t.change.h24) > Math.abs(best.change.h24 ?? 0)) best = t;
  }
  return best && best.change.h24 !== 0 ? best : null;
}

export type Art = 'entry' | 'stand' | 'exit' | 'snapshot' | 'board' | 'extension';

export interface Feature {
  art: Art;
  title: string;
  body: string;
  /** Where the tile leads; null for a feature that lives inside the token view. */
  href: string | null;
  cta: string;
}

/** The feature tiles, in the order a visitor meets them. */
export const FEATURES: readonly Feature[] = [
  {
    art: 'entry',
    title: "Holders' avg entry and breakeven walls",
    body: 'What holders paid on average, how much of the supply is underwater, and the prices where clusters of them get their money back.',
    href: null,
    cta: 'Search a token',
  },
  {
    art: 'stand',
    title: 'Where you stand',
    body: 'Connect a wallet or paste any address to see your entry against everyone else’s, and how far you are from even.',
    href: PORTFOLIO_PATH,
    cta: 'Open your portfolio',
  },
  {
    art: 'exit',
    title: 'The cheapest way out',
    body: 'Every pool ranked by what you’d actually get for your size, with a split across pools when that pays more.',
    href: null,
    cta: 'Search a token',
  },
  {
    art: 'board',
    title: 'The Underwater Board',
    body: 'Trending Solana tokens ranked by how much of their supply sits above today’s price.',
    href: BOARD_PATH,
    cta: 'See the board',
  },
  {
    art: 'snapshot',
    title: 'Snapshots anyone can verify',
    body: 'Write what you saw to Solana as a memo, then share a page that checks it against the chain.',
    href: '/verify',
    cta: 'Verify a snapshot',
  },
  {
    art: 'extension',
    title: 'On the sites you already use',
    body: 'The browser extension shows a token’s avg entry right on the trading sites you already use. Watch tokens and get alerts too.',
    href: EXTENSION_PATH,
    cta: 'Get the extension',
  },
];

/** "How Fathom reads a token", in three steps. */
export const STEPS: readonly { title: string; body: string }[] = [
  { title: 'Known buy prices', body: 'CoinGecko’s top holders and top traders, each with what they paid.' },
  { title: 'The trade tape fills the rest', body: 'Up to 2,500 recent trades price the supply those lists don’t cover.' },
  { title: 'One honest read', body: 'Avg entry, walls and exits, with how much of the supply is priced, so a thin read says so.' },
];
