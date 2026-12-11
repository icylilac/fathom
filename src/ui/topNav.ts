/** The main sections in the top bar, and which page lights up each one. */
import { BOARD_PATH } from './boardUrl.ts';
import { PORTFOLIO_PATH } from './portfolioUrl.ts';
import { WATCHLIST_PATH } from './watchUrl.ts';

export type Page = 'home' | 'board' | 'token' | 'verify' | 'glossary' | 'watchlist' | 'portfolio' | 'extension';

interface NavItem {
  label: string;
  /** A shorter label for phones, where five sections share one row. */
  short?: string;
  href: string | null;
  pages: readonly Page[];
}

/** Every section is linked; an item without an href would show as "soon". */
export const NAV: readonly NavItem[] = [
  { label: 'Check', href: '/', pages: ['home', 'token'] },
  { label: 'Underwater Board', short: 'Board', href: BOARD_PATH, pages: ['board'] },
  { label: 'Watchlist', href: WATCHLIST_PATH, pages: ['watchlist'] },
  { label: 'Portfolio', href: PORTFOLIO_PATH, pages: ['portfolio'] },
  { label: 'Verify', href: '/verify', pages: ['verify'] },
];

/** The section a page belongs to, for aria-current. */
export function currentItem(page: Page): string | null {
  return NAV.find((n) => n.pages.includes(page))?.label ?? null;
}
