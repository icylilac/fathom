/**
 * The home page: search first, then what's trending, the visitor's own tokens, what Fathom shows
 * for any token, and how a read is made.
 */
import { biggestMove, FEATURES, STEPS, TRY } from '../home/model.ts';
import { useTrending } from '../home/useTrending.ts';
import { recentStore, useRecent } from '../search/useRecent.ts';
import { useWatchlist } from '../watch/useWatchlist.ts';
import { BOARD_PATH } from './boardUrl.ts';
import { Change } from './Change.tsx';
import { EXTENSION_PATH } from './extensionUrl.ts';
import { FeatureArt } from './FeatureArt.tsx';
import { usd, usdShort } from './format.ts';
import { openToken } from './openToken.ts';
import { SearchBox } from './SearchBox.tsx';
import { TokenIcon } from './TokenIcon.tsx';
import { tokenHref } from './tokenUrl.ts';
import { usePageTitle } from './usePageTitle.ts';
import { WATCHLIST_PATH } from './watchUrl.ts';

export function HomeView() {
  // The bare name and tagline, as in index.html, so a shared home link reads the same.
  usePageTitle('');
  return (
    <div className="home">
      <Hero />
      <Trending />
      <YourTokens />
      <Features />
      <HowItReads />
      <ExtensionBand />
    </div>
  );
}

function Hero() {
  return (
    <section className="home-hero">
      <p className="eyebrow num">Solana · holder cost basis · read-only</p>
      <h1>Know where you stand on any Solana token.</h1>
      <p className="home-sub">
        See what holders paid, how much of the supply is underwater, where they get back to even, and the cheapest way out. Search by name, $ticker or address.
      </p>
      <div className="home-search">
        <SearchBox size="hero" placeholder="Search by name, $ticker or address" />
      </div>
      <div className="home-try">
        <span>Try</span>
        {TRY.map((t) => (
          <button key={t.mint} type="button" className="try-chip" onClick={() => openToken({ ...t, image: null })}>
            {t.symbol}
          </button>
        ))}
        <span className="home-try-or">
          or press <kbd>/</kbd> to search
        </span>
      </div>
    </section>
  );
}

function Trending() {
  const state = useTrending();
  if (state.status === 'error') return null;
  const move = state.status === 'ready' ? biggestMove(state.tokens) : null;
  return (
    <section className="home-section" aria-labelledby="trending-title">
      <div className="home-section-head">
        <div>
          <h2 id="trending-title">Trending on Solana now</h2>
          <p>
            {move ? (
              <>
                Biggest move in 24h: <strong>{move.symbol}</strong> <Change ratio={move.change.h24! / 100} />.{' '}
              </>
            ) : null}
            The six hottest pools over 6 hours, from CoinGecko.
          </p>
        </div>
        <a className="home-more" href={BOARD_PATH}>
          Who’s underwater? See the board →
        </a>
      </div>
      <div className="trend-grid" aria-busy={state.status === 'loading'}>
        {state.status === 'loading'
          ? Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="trend-card trend-card-sk" aria-hidden="true">
                <span className="sk sk-label" />
                <span className="sk sk-value" />
                <span className="sk sk-sub" />
              </div>
            ))
          : state.tokens.map((t) => (
              <a key={t.mint} className="trend-card" href={tokenHref(t.mint)} onClick={() => recentStore().note(t)}>
                <span className="trend-rank num">#{t.rank}</span>
                <TokenIcon image={t.image} symbol={t.symbol} size={34} />
                <span className="trend-names">
                  <strong>{t.symbol}</strong>
                  <small>{t.name}</small>
                </span>
                <span className="trend-nums num">
                  <span>{usd(t.priceUsd)}</span>
                  <small>
                    <Change ratio={t.change.h24 === null ? null : t.change.h24 / 100} />
                  </small>
                </span>
                <span className="trend-foot num">
                  vol {usdShort(t.volume24hUsd)} · mcap {usdShort(t.marketCapUsd ?? t.fdvUsd)}
                </span>
              </a>
            ))}
      </div>
    </section>
  );
}

function YourTokens() {
  const recent = useRecent();
  const watched = useWatchlist();
  if (!recent.length && !watched.length) return null;
  return (
    <section className="home-section home-yours" aria-labelledby="yours-title">
      <div className="home-section-head">
        <h2 id="yours-title">Pick up where you left off</h2>
        {watched.length > 0 && (
          <a className="home-more" href={WATCHLIST_PATH}>
            Your watchlist ({watched.length}) →
          </a>
        )}
      </div>
      <div className="yours-rows">
        {watched.length > 0 && <TokenChips label="Watching" tokens={watched.slice(0, 8)} />}
        {recent.length > 0 && <TokenChips label="Recent" tokens={recent} onClear={() => recentStore().clear()} />}
      </div>
    </section>
  );
}

function TokenChips({
  label,
  tokens,
  onClear,
}: {
  label: string;
  tokens: readonly { mint: string; symbol: string; name: string; image: string | null }[];
  onClear?: () => void;
}) {
  return (
    <div className="yours-row">
      <span className="yours-label">{label}</span>
      <div className="yours-chips">
        {tokens.map((t) => (
          <a key={t.mint} className="token-chip" href={tokenHref(t.mint)} title={t.name}>
            <TokenIcon image={t.image} symbol={t.symbol} size={20} />
            {t.symbol || `${t.mint.slice(0, 4)}…`}
          </a>
        ))}
        {onClear && (
          <button type="button" className="link" onClick={onClear}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

function Features() {
  return (
    <section className="home-section" aria-labelledby="features-title">
      <div className="home-section-head">
        <h2 id="features-title">What you get for any token</h2>
      </div>
      <div className="feature-grid">
        {FEATURES.map((f) => (
          <article key={f.art} className="feature">
            <FeatureArt art={f.art} />
            <h3>{f.title}</h3>
            <p>{f.body}</p>
            {f.href ? (
              <a href={f.href}>{f.cta} →</a>
            ) : (
              <button type="button" className="link" onClick={() => document.getElementById('mint')?.focus()}>
                {f.cta} →
              </button>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function HowItReads() {
  return (
    <section className="home-section" aria-labelledby="how-title">
      <div className="home-section-head">
        <h2 id="how-title">How Fathom reads a token</h2>
      </div>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <span className="step-n num">{String(i + 1).padStart(2, '0')}</span>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ExtensionBand() {
  return (
    <section className="home-band">
      <div>
        <h2>Take the avg entry with you</h2>
        <p>The Fathom extension adds a small chip on the trading sites you already use. It shows what holders paid for the token you're looking at.</p>
      </div>
      <a className="button primary" href={EXTENSION_PATH}>
        Get the extension
      </a>
    </section>
  );
}
