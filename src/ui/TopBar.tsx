/** The header on every page: the brand, which goes home, and the way to the board. */
import { BOARD_PATH } from './boardUrl.ts';

export function TopBar({ page }: { page: 'home' | 'board' | 'token' | 'verify' }) {
  return (
    <header className="top">
      <a className="brand" href="/">
        fathom
      </a>
      <nav className="top-nav" aria-label="Main">
        <a href="/" aria-current={page === 'home' ? 'page' : undefined}>
          Check a token
        </a>
        <a href={BOARD_PATH} aria-current={page === 'board' ? 'page' : undefined}>
          Waterline Board
        </a>
      </nav>
    </header>
  );
}
