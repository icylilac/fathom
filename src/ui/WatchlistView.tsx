/**
 * /watchlist: every starred token with its live price, the change since it was starred, and
 * where it sits against the holders' avg entry and the next wall from its last full read.
 */
import { useEffect, useMemo, type ReactNode } from 'react';
import { BOARD_PATH, tokenHref } from './boardUrl.ts';
import { ago, finePct, signedPct, usd } from './format.ts';
import { toneClass, withArrow } from './tone.ts';
import { UpdatedAgo } from './UpdatedAgo.tsx';
import { WatchButton } from './WatchButton.tsx';
import { useTokenPrices } from '../watch/useTokenPrices.ts';
import { useWatchlist } from '../watch/useWatchlist.ts';
import { watchRows } from '../watch/view.ts';

export const WATCHLIST_PATH = '/watchlist';

export function isWatchlistPath(pathname: string): boolean {
  return /^\/watchlist\/?$/.test(pathname);
}

export function WatchlistView({ children }: { children?: ReactNode }) {
  const list = useWatchlist();
  const mints = useMemo(() => list.map((w) => w.mint), [list]);
  const prices = useTokenPrices(mints);
  const rows = useMemo(() => watchRows(list, prices.tokens), [list, prices.tokens]);

  useEffect(() => {
    const before = document.title;
    document.title = 'Watchlist · Fathom';
    return () => {
      document.title = before;
    };
  }, []);

  return (
    <section className="watchlist">
      <header className="board-head">
        <h1>Watchlist</h1>
        <p>The tokens you starred, priced every minute while this tab is open. Saved in this browser only.</p>
      </header>

      {!list.length && (
        <div className="empty-card">
          <p>
            Nothing starred yet. Press <strong>☆ Watch</strong> on any token, or star rows on the <a href={BOARD_PATH}>Underwater Board</a>.
          </p>
        </div>
      )}

      {list.length > 0 && (
        <>
          {prices.at !== null && <UpdatedAgo at={prices.at} onRefresh={() => window.location.reload()} />}
          {prices.error && <p className="note">Couldn&apos;t reach CoinGecko for prices just now. Showing the last ones read.</p>}
          <div className="table-card board-table-wrap">
            <table className="walls-table watch-table">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Price</th>
                  <th scope="col">Since added</th>
                  <th scope="col">vs avg entry</th>
                  <th scope="col">To next wall</th>
                  <th scope="col">Last read</th>
                  <th scope="col">
                    <span className="sr-only">Watch</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const w = r.watched;
                  return (
                    <tr key={w.mint}>
                      <td>
                        <a className="board-token" href={tokenHref(w.mint).replace('&from=board', '')}>
                          {w.image ? <img src={w.image} alt="" width={28} height={28} loading="lazy" /> : <span className="board-dot" aria-hidden="true" />}
                          <span>
                            <span className="board-symbol">{w.symbol}</span>
                            <span className="muted">{w.name}</span>
                          </span>
                        </a>
                      </td>
                      <td>{r.priceUsd === null ? <span className="sk sk-cell" aria-label="Reading" /> : usd(r.priceUsd)}</td>
                      <td className={toneClass(r.sinceAdded)}>{withArrow(signedPct(r.sinceAdded), r.sinceAdded)}</td>
                      <td className={toneClass(r.vsAvgEntry)}>{w.last ? withArrow(signedPct(r.vsAvgEntry), r.vsAvgEntry) : <span className="muted">Open it once</span>}</td>
                      <td>{r.toNextWall === null ? <span className="muted">{w.last ? 'None ahead' : 'n/a'}</span> : finePct(r.toNextWall)}</td>
                      <td className="muted">{w.last ? ago(w.last.at) : 'Never'}</td>
                      <td>
                        <WatchButton compact token={{ mint: w.mint, symbol: w.symbol, name: w.name, image: w.image, priceUsd: r.priceUsd }} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="note">
            The avg entry and the next wall come from the last time you opened each token, so open one to refresh them. Prices are live from CoinGecko.
          </p>
        </>
      )}
      {children}
    </section>
  );
}
