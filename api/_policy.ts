/**
 * What the CoinGecko proxy will forward, and how long the edge may share each answer.
 * Files starting with "_" are not deployed as routes by Vercel.
 */

/** Read-only paths Fathom needs. Anything else gets a 404, so the key can't be used for other calls. */
const ALLOWED: RegExp[] = [
  /^onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}(\/(info|pools|top_holders|top_traders|holders_chart|trades|trades\/range|ohlcv\/(minute|hour|day)))?$/,
  /^onchain\/networks\/solana\/pools\/multi\/[1-9A-HJ-NP-Za-km-z,]+$/,
  // Watchlist and portfolio prices: up to 30 tokens in one call.
  /^onchain\/networks\/solana\/tokens\/multi\/[1-9A-HJ-NP-Za-km-z]{32,44}(,[1-9A-HJ-NP-Za-km-z]{32,44}){0,29}$/,
  /^onchain\/networks\/solana\/pools\/[1-9A-HJ-NP-Za-km-z]{32,44}(\/(trades|ohlcv\/(minute|hour|day)))?$/,
  /^onchain\/networks\/solana\/trending_pools$/,
  /^onchain\/pools\/trending_search$/,
  /^onchain\/search\/pools$/,
  /^simple\/price$/,
];

export function normalisePath(raw: string): string {
  return raw.replace(/^\/+/, '').replace(/\/+$/, '');
}

export function isAllowed(path: string): boolean {
  const p = normalisePath(path);
  if (p.includes('..')) return false;
  return ALLOWED.some((re) => re.test(p));
}

/** Seconds a successful response may be shared at the edge. Slow-moving data is cached longer. */
export function edgeTtl(path: string): number {
  const p = normalisePath(path);
  if (p.endsWith('/holders_chart')) return 3600;
  if (p.endsWith('/top_holders') || p.endsWith('/top_traders') || p.endsWith('/info')) return 600;
  if (p.includes('/ohlcv/')) return 300;
  if (p.endsWith('/trades/range')) return 120;
  // Every visitor to the board asks for the same list, and CoinGecko re-ranks it every few minutes.
  if (p.endsWith('/trending_pools')) return 180;
  // Pool reserves move with every swap; a quote should never be more than half a minute old.
  if (p.endsWith('/trades') || p.endsWith('/pools')) return 30;
  return 60;
}
