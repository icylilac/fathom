import { useEffect, useState, type FormEvent } from 'react';
import { cg } from './cg/client.ts';
import { holderCoverage, MINT_RE, type HolderCoverage } from './cg/coverage.ts';
import { parseInfo, parseTopHolders, parseToken } from './cg/parse.ts';
import type { TokenInfo, TokenMarket } from './cg/types.ts';
import { AllAlerts } from './ui/AllAlerts.tsx';
import { BoardView } from './ui/BoardView.tsx';
import { ExtensionView } from './ui/ExtensionView.tsx';
import { isExtensionPath } from './ui/extensionUrl.ts';
import { Footer } from './ui/Footer.tsx';
import { BOARD_PATH, cameFromBoard, isBoardPath } from './ui/boardUrl.ts';
import { usd } from './ui/format.ts';
import { isGlossaryPath } from './ui/glossary.ts';
import { GlossaryView } from './ui/GlossaryView.tsx';
import { isVerifyHome, readVerifyPath } from './ui/snapshotView.ts';
import { TokenView } from './ui/TokenView.tsx';
import { TopBar } from './ui/TopBar.tsx';
import { VerifyHome } from './ui/VerifyHome.tsx';
import { VerifyView } from './ui/VerifyView.tsx';
import { isWatchlistPath } from './ui/watchUrl.ts';
import { isPortfolioPath } from './ui/portfolioUrl.ts';
import { PortfolioView } from './ui/PortfolioView.tsx';
import { WatchlistView } from './ui/WatchlistView.tsx';

const PRESETS = [
  { label: 'USELESS', mint: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk' },
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
];

interface Check {
  token: TokenMarket;
  info: TokenInfo;
  coverage: HolderCoverage;
}

/** `?mint=<address>` opens the app with that token checked, so a check can be linked. */
function initialMint(): string | null {
  const m = new URLSearchParams(window.location.search).get('mint');
  return m && MINT_RE.test(m) ? m : null;
}

/** `?mint=<address>&view=waterline` opens the token view, so an analysis can be linked too. */
function initialView(): string | null {
  const m = initialMint();
  return m && new URLSearchParams(window.location.search).get('view') === 'waterline' ? m : null;
}

function setUrl(mint: string | null, view: 'waterline' | null) {
  const q = new URLSearchParams();
  if (mint) q.set('mint', mint);
  if (view) q.set('view', view);
  const next = `${window.location.pathname}${q.size ? `?${q}` : ''}`;
  if (next !== `${window.location.pathname}${window.location.search}`) window.history.pushState(null, '', next);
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
  return <Checker />;
}

function Checker() {
  const [mint, setMint] = useState(() => initialMint() ?? PRESETS[0]!.mint);
  const [check, setCheck] = useState<Check | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewMint, setViewMint] = useState<string | null>(initialView);

  async function run(target: string) {
    const m = target.trim();
    if (!MINT_RE.test(m)) {
      setError('That does not look like a Solana token address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const base = `onchain/networks/solana/tokens/${m}`;
      const [token, info, holders] = await Promise.all([
        cg.get(base),
        cg.get(`${base}/info`),
        cg.get(`${base}/top_holders`, { holders: 40, include_pnl_details: true }),
      ]);
      setCheck({ token: parseToken(token), info: parseInfo(info), coverage: holderCoverage(parseTopHolders(holders)) });
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(
        status === 404
          ? 'CoinGecko has no onchain data for this token yet.'
          : status === 429
            ? 'Rate-limited by CoinGecko. Try again in a minute.'
            : 'Could not load this token. Try again.',
      );
      setCheck(null);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const m = initialMint();
    if (m && !initialView()) void run(m);
    // Runs once on load for a linked token.
  }, []);

  useEffect(() => {
    // Back and forward move between the data check and the token view.
    const onPop = () => setViewMint(initialView());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setUrl(mint.trim(), null);
    void run(mint);
  }

  function openWaterline(target: string) {
    const m = target.trim();
    if (!MINT_RE.test(m)) {
      setError('That does not look like a Solana token address.');
      return;
    }
    setError(null);
    setMint(m);
    setUrl(m, 'waterline');
    setViewMint(m);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function closeWaterline() {
    // Opened from the board: go back to it, with its sort and window if it's the page we came from.
    if (cameFromBoard(window.location.search)) {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.origin === window.location.origin && isBoardPath(ref.pathname)) window.history.back();
      else window.location.assign(BOARD_PATH);
      return;
    }
    const m = viewMint;
    setUrl(m, null);
    setViewMint(null);
    if (m && check?.token.address !== m) void run(m);
  }

  if (viewMint) {
    return (
      <div className="wrap">
        <TopBar page="token" />
        <TokenView key={viewMint} mint={viewMint} onBack={closeWaterline} backLabel={cameFromBoard(window.location.search) ? 'Back to the board' : undefined} />
        <Footer>Data by CoinGecko API</Footer>
      </div>
    );
  }

  const c = check?.coverage;
  return (
    <div className="wrap">
      <TopBar page="home" />

      <section className="hero">
        <h1>Know where you stand on any Solana token.</h1>
        <p>
          Who is in profit, where holders bought, and the cheapest way out. Paste a token to see its holders' avg entry and breakeven walls, or check how much
          buy-price data CoinGecko has for it.
        </p>
        <p className="hero-board">
          <a href={BOARD_PATH}>Or see which trending tokens have the most holders underwater on the Underwater Board →</a>
        </p>
      </section>

      <form className="search" onSubmit={onSubmit}>
        <label htmlFor="mint" style={{ position: 'absolute', left: -9999 }}>
          Token address
        </label>
        <input id="mint" value={mint} onChange={(e) => setMint(e.target.value)} placeholder="Paste a Solana token address" spellCheck={false} />
        <button type="button" className="primary" onClick={() => openWaterline(mint)}>
          See the avg entry
        </button>
        <button type="submit" disabled={busy}>
          {busy ? 'Checking…' : 'Check data'}
        </button>
      </form>
      <div className="presets">
        Try
        {PRESETS.map((p) => (
          <button
            key={p.mint}
            type="button"
            onClick={() => {
              setMint(p.mint);
              void run(p.mint);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {check && c && (
        <>
          <div className="grid">
            <div className="card">
              <div className="label">{check.token.name}</div>
              <div className="value">{usd(check.token.priceUsd)}</div>
            </div>
            <div className="card">
              <div className="label">Holders</div>
              <div className="value">{check.info.holdersCount?.toLocaleString('en-US') ?? 'n/a'}</div>
            </div>
            <div className="card">
              <div className="label">Top 40 hold</div>
              <div className="value">{c.supplyPct.toFixed(1)}%</div>
            </div>
            <div className="card">
              <div className="label">Supply with a known buy price</div>
              <div className="value">{c.knownSupplyPct.toFixed(1)}%</div>
              <div className="meter" aria-hidden="true">
                <span style={{ width: `${Math.min(100, c.knownSupplyPct)}%` }} />
              </div>
            </div>
            <div className="card">
              <div className="label">Their average buy price</div>
              <div className="value">{usd(c.avgBuyUsd)}</div>
            </div>
          </div>
          <p className="note">
            {c.withBasis} of {c.holders} top holders have a known buy price. The full check fills in the rest of the supply from top traders and the trade tape.
          </p>
          <button type="button" className="primary" onClick={() => openWaterline(check.token.address)}>
            See the {check.token.symbol} avg entry →
          </button>
        </>
      )}

      <Footer>Data by CoinGecko API</Footer>
    </div>
  );
}
