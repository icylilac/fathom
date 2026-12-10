/** The main sections in the top bar, and which page lights up each one. */
import { BOARD_PATH } from './boardUrl.ts';

export type Page = 'home' | 'board' | 'token' | 'verify' | 'glossary';

interface NavItem {
  label: string;
  href: string | null;
  pages: readonly Page[];
}

/** Watchlist and Portfolio are on the roadmap: shown, marked "soon", not yet linked. */
export const NAV: readonly NavItem[] = [
  { label: 'Check', href: '/', pages: ['home', 'token'] },
  { label: 'Underwater Board', href: BOARD_PATH, pages: ['board'] },
  { label: 'Watchlist', href: null, pages: [] },
  { label: 'Portfolio', href: null, pages: [] },
  { label: 'Verify', href: '/verify', pages: ['verify'] },
];

/** The section a page belongs to, for aria-current. */
export function currentItem(page: Page): string | null {
  return NAV.find((n) => n.pages.includes(page))?.label ?? null;
}
