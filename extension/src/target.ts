/**
 * Which token a page is about. Most sites put the mint in the URL; GeckoTerminal puts a pool
 * there, which the background worker turns into its base token; DEX Screener lowercases its pair
 * addresses, so for it (and as a fallback anywhere) the page's own explorer links name the mint.
 */
import { MINT_RE } from '../../src/cg/coverage.ts';
import { QUOTE_MINTS } from '../../src/board/trending.ts';

export type Target = { kind: 'mint'; address: string } | { kind: 'pool'; address: string };

const isAddress = (s: string | undefined): s is string => s !== undefined && MINT_RE.test(s);
/** SOL, USDC and USDT are the other side of almost every pair, never the token a page is about. */
const isToken = (s: string | undefined): s is string => isAddress(s) && !QUOTE_MINTS.has(s);

const mint = (address: string): Target => ({ kind: 'mint', address });

/** The token in a page URL, or null when the URL doesn't name one. */
export function targetFromUrl(href: string): Target | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  switch (host) {
    case 'solscan.io':
      return parts[0] === 'token' && isToken(parts[1]) ? mint(parts[1]) : null;
    case 'birdeye.so': {
      // /token/<mint>?chain=solana, or /solana/token/<mint>.
      const i = parts.indexOf('token');
      const chain = url.searchParams.get('chain');
      const solana = chain === 'solana' || parts[0] === 'solana' || chain === null;
      return i >= 0 && solana && isToken(parts[i + 1]) ? mint(parts[i + 1]!) : null;
    }
    case 'pump.fun': {
      // /coin/<mint>, and older /<mint> links.
      const id = parts[0] === 'coin' ? parts[1] : parts[0];
      return isToken(id) ? mint(id) : null;
    }
    case 'gmgn.ai': {
      // /sol/token/<mint>, sometimes with a referral prefix: /sol/token/abc123_<mint>.
      const id = parts[0] === 'sol' && parts[1] === 'token' ? parts[2]?.split('_').pop() : undefined;
      return isToken(id) ? mint(id) : null;
    }
    case 'jup.ag': {
      // /tokens/<mint>, or /swap/<sell>-<buy>: the side that isn't SOL or a stablecoin.
      if (parts[0] === 'tokens') return isToken(parts[1]) ? mint(parts[1]) : null;
      if (parts[0] === 'swap' && parts[1]) {
        const side = parts[1].split('-').reverse().find(isToken);
        return side ? mint(side) : null;
      }
      return null;
    }
    case 'geckoterminal.com':
      return parts[0] === 'solana' && parts[1] === 'pools' && isAddress(parts[2]) ? { kind: 'pool', address: parts[2] } : null;
    default:
      return null;
  }
}

const EXPLORER_LINK = /(?:solscan\.io\/token|solana\.fm\/address|explorer\.solana\.com\/address|birdeye\.so\/token)\/([1-9A-HJ-NP-Za-km-z]{32,44})/;

/**
 * The token the page's explorer links point at most often, for sites whose URL doesn't carry
 * the mint (DEX Screener). Quote tokens don't count.
 */
export function targetFromLinks(hrefs: readonly string[]): Target | null {
  const counts = new Map<string, number>();
  for (const href of hrefs) {
    const m = EXPLORER_LINK.exec(href)?.[1];
    if (isToken(m)) counts.set(m, (counts.get(m) ?? 0) + 1);
  }
  let best: string | null = null;
  for (const [address, n] of counts) if (best === null || n > counts.get(best)!) best = address;
  return best ? mint(best) : null;
}

/** The URL first, then the page's links. */
export function findTarget(href: string, linkHrefs: () => readonly string[]): Target | null {
  return targetFromUrl(href) ?? targetFromLinks(linkHrefs());
}
