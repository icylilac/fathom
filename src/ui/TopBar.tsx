/** The bar on every page: the brand, the main sections, and where Fathom reads from. Sticks to the top. */
import { AlertWatcher } from './AlertWatcher.tsx';
import { OPEN_PALETTE, Shortcuts } from './Shortcuts.tsx';
import { NAV, type Page } from './topNav.ts';
import { TickerTape } from './TickerTape.tsx';
import { WalletChip } from './WalletChip.tsx';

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
                {item.short ? (
                  <>
                    <span className="nav-long">{item.label}</span>
                    <span className="nav-short" aria-hidden="true">
                      {item.short}
                    </span>
                  </>
                ) : (
                  item.label
                )}
              </a>
            ) : (
              <span key={item.label} className="soon" aria-disabled="true" title="Coming soon">
                {item.label}
                <small>soon</small>
              </span>
            ),
          )}
        </nav>
        <button type="button" className="top-search" onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE))} aria-keyshortcuts="Control+K Meta+K">
          <span aria-hidden="true">⌕</span>
          <span className="top-search-label">Search tokens</span>
          <kbd aria-hidden="true">{isMac() ? '⌘' : 'Ctrl'}</kbd>
          <kbd aria-hidden="true">K</kbd>
        </button>
        <div className="top-status">
          <span className="net-pill" title="Prices from CoinGecko's Solana onchain data; wallets and snapshots read from Solana mainnet">
            <span className="net-dot" aria-hidden="true" />
            Solana mainnet
          </span>
          <span className="ro-badge" title="Fathom reads public data. It never asks to move your tokens; a snapshot only writes a memo you sign.">
            Read-only
          </span>
          <WalletChip />
        </div>
      </div>
      <TickerTape />
      <AlertWatcher />
      <Shortcuts />
    </header>
  );
}

function isMac(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}
