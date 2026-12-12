import { useEffect, useState } from 'react';
import { MINT_RE } from './cg/coverage.ts';
import { AllAlerts } from './ui/AllAlerts.tsx';
import { BoardView } from './ui/BoardView.tsx';
import { ExtensionView } from './ui/ExtensionView.tsx';
import { isExtensionPath } from './ui/extensionUrl.ts';
import { Footer } from './ui/Footer.tsx';
import { BOARD_PATH, cameFromBoard, isBoardPath } from './ui/boardUrl.ts';
import { isGlossaryPath } from './ui/glossary.ts';
import { GlossaryView } from './ui/GlossaryView.tsx';
import { HomeView } from './ui/HomeView.tsx';
import { isHomePath } from './ui/homeUrl.ts';
import { NotFoundView } from './ui/NotFoundView.tsx';
import { isVerifyHome, readVerifyPath } from './ui/snapshotView.ts';
import { TokenView } from './ui/TokenView.tsx';
import { TopBar } from './ui/TopBar.tsx';
import { VerifyHome } from './ui/VerifyHome.tsx';
import { VerifyView } from './ui/VerifyView.tsx';
import { isWatchlistPath } from './ui/watchUrl.ts';
import { isPortfolioPath } from './ui/portfolioUrl.ts';
import { PortfolioView } from './ui/PortfolioView.tsx';
import { WatchlistView } from './ui/WatchlistView.tsx';

/** The token in the link, if it's a well-formed address. */
function initialMint(): string | null {
  const m = new URLSearchParams(window.location.search).get('mint');
  return m && MINT_RE.test(m) ? m : null;
}

/**
 * `?mint=<address>&view=waterline` opens the token view, so an analysis can be linked. Old links to
 * the data check (`?mint=` alone) open the token view too, since the data check is now part of it.
 */
function initialView(): string | null {
  return initialMint();
}

/** Back to the bare home page, as a new history entry so Back returns to the token. */
function goHome() {
  if (window.location.search) window.history.pushState(null, '', window.location.pathname);
}

export function App() {
  // /verify/<signature> is its own page: a snapshot's public record.
  const verify = readVerifyPath(window.location.pathname);
  if (verify) {
    return (
      <div className="wrap">
        <TopBar page="verify" />
        <VerifyView signature={verify} />
        <Footer>Data by CoinGecko API · Recorded on Solana</Footer>
      </div>
    );
  }
  if (isVerifyHome(window.location.pathname)) {
    return (
      <div className="wrap">
        <TopBar page="verify" />
        <VerifyHome />
        <Footer>Recorded on Solana</Footer>
      </div>
    );
  }
  if (isWatchlistPath(window.location.pathname)) {
    return (
      <div className="wrap">
        <TopBar page="watchlist" />
        <WatchlistView>
          <AllAlerts />
        </WatchlistView>
        <Footer>Data by CoinGecko API</Footer>
      </div>
    );
  }
  if (isPortfolioPath(window.location.pathname)) {
    return (
      <div className="wrap">
        <TopBar page="portfolio" />
        <PortfolioView />
        <Footer>Data by CoinGecko API · Balances from Solana</Footer>
      </div>
    );
  }
  if (isGlossaryPath(window.location.pathname)) {
    return (
      <div className="wrap">
        <TopBar page="glossary" />
        <GlossaryView />
        <Footer>Data by CoinGecko API · Recorded on Solana</Footer>
      </div>
    );
  }
  if (isExtensionPath(window.location.pathname)) {
    return (
      <div className="wrap">
        <TopBar page="extension" />
        <ExtensionView />
        <Footer>Data by CoinGecko API</Footer>
      </div>
    );
  }
  // /board is the Underwater Board: trending tokens ranked by how many holders are underwater.
  if (isBoardPath(window.location.pathname)) {
    return (
      <div className="wrap">
        <TopBar page="board" />
        <BoardView />
        <Footer>Data by CoinGecko API</Footer>
      </div>
    );
  }
  if (!isHomePath(window.location.pathname)) {
    return (
      <div className="wrap">
        <TopBar page="home" />
        <NotFoundView />
        <Footer>Data by CoinGecko API</Footer>
      </div>
    );
  }
  return <Checker />;
}

function Checker() {
  const [viewMint, setViewMint] = useState<string | null>(initialView);

  useEffect(() => {
    // Back and forward move between the home page and the token view.
    const onPop = () => setViewMint(initialView());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function closeToken() {
    // Opened from the board: go back to it, with its sort and window if it's the page we came from.
    if (cameFromBoard(window.location.search)) {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin === window.location.origin && isBoardPath(ref.pathname)) window.history.back();
      else window.location.assign(BOARD_PATH);
      return;
    }
    goHome();
    setViewMint(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  if (viewMint) {
    return (
      <div className="wrap">
        <TopBar page="token" />
        <TokenView key={viewMint} mint={viewMint} onBack={closeToken} backLabel={cameFromBoard(window.location.search) ? 'Back to the board' : undefined} />
        <Footer>Data by CoinGecko API</Footer>
      </div>
    );
  }

  return (
    <div className="wrap">
      <TopBar page="home" />
      <HomeView />
      <Footer>Data by CoinGecko API</Footer>
    </div>
  );
}
