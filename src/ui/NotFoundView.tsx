/** A page the app doesn't have: say so plainly, and offer the search and the main sections. */
import { useEffect } from 'react';
import { BOARD_PATH } from './boardUrl.ts';
import { SearchBox } from './SearchBox.tsx';
import { WATCHLIST_PATH } from './watchUrl.ts';

export function NotFoundView() {
  useEffect(() => {
    document.title = 'Page not found · Fathom';
  }, []);
  return (
    <section className="not-found">
      <p className="eyebrow num">404</p>
      <h1>Nothing at this depth.</h1>
      <p className="home-sub">
        There’s no page at <code>{window.location.pathname}</code>. Search for a token, or head to one of these.
      </p>
      <div className="home-search">
        <SearchBox size="hero" placeholder="Search by name, $ticker or address" />
      </div>
      <p className="not-found-links">
        <a href="/">Home</a>
        <a href={BOARD_PATH}>Underwater Board</a>
        <a href={WATCHLIST_PATH}>Watchlist</a>
        <a href="/verify">Verify a snapshot</a>
      </p>
    </section>
  );
}
