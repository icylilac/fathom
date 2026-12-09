/** The bar on every page: the brand, the main sections, and where Fathom reads from. Sticks to the top. */
import { BOARD_PATH } from './boardUrl.ts';

export type Page = 'home' | 'board' | 'token' | 'verify';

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

export function TopBar({ page }: { page: Page }) {
  return (
    <header className="top">
      <div className="top-inner">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true" />
          fathom
        </a>
        <nav className="top-nav" aria-label="Main">
          {NAV.map((item) =>
            item.href ? (
              <a key={item.label} href={item.href} aria-current={item.pages.includes(page) ? 'page' : undefined}>
                {item.label}
              </a>
            ) : (
              <span key={item.label} className="soon" aria-disabled="true" title="Coming soon">
                {item.label}
                <small>soon</small>
              </span>
            ),
          )}
        </nav>
        <div className="top-status">
          <span className="net-pill" title="Prices from CoinGecko's Solana onchain data; wallets and snapshots read from Solana mainnet">
            <span className="net-dot" aria-hidden="true" />
            Solana mainnet
          </span>
          <span className="ro-badge" title="Fathom reads public data. It never asks to move your tokens; a snapshot only writes a memo you sign.">
            Read-only
          </span>
        </div>
      </div>
    </header>
  );
}
