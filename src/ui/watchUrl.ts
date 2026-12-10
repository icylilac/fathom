/** Where the watchlist lives. */
export const WATCHLIST_PATH = '/watchlist';

export function isWatchlistPath(pathname: string): boolean {
  return /^\/watchlist\/?$/.test(pathname);
}
