/**
 * The ticker tape under the top bar: every watched token with its live price and its change
 * since it was starred, scrolling slowly. Hovering pauses it; reduced motion stops it. Hidden
 * when nothing is watched.
 */
import { useMemo } from 'react';
import { signedPct, usd } from './format.ts';
import { toneClass, withArrow } from './tone.ts';
import { useTokenPrices } from '../watch/useTokenPrices.ts';
import { useWatchlist } from '../watch/useWatchlist.ts';
import { watchRows } from '../watch/view.ts';
import { WATCHLIST_PATH } from './watchUrl.ts';
import { tokenHref } from './tokenUrl.ts';

export function TickerTape() {
  const list = useWatchlist();
  const mints = useMemo(() => list.map((w) => w.mint), [list]);
  const prices = useTokenPrices(mints);
  const rows = useMemo(() => watchRows(list, prices.tokens), [list, prices.tokens]);
  if (!rows.length) return null;

  const items = rows.map((r) => (
    <a key={r.watched.mint} className="tape-item" href={tokenHref(r.watched.mint)}>
      <span className="tape-symbol">{r.watched.symbol}</span>
      <span className="num">{usd(r.priceUsd)}</span>
      {r.sinceAdded !== null && <span className={toneClass(r.sinceAdded)}>{withArrow(signedPct(r.sinceAdded), r.sinceAdded)}</span>}
    </a>
  ));
  // Few tokens don't fill the strip, so they sit still; more scroll, drawn twice so the loop is seamless.
  const scroll = rows.length > 4;

  return (
    <div className="tape" role="region" aria-label="Watchlist prices">
      <a className="tape-label" href={WATCHLIST_PATH}>
        ★ Watching
      </a>
      <div className="tape-track">
        <div className={`tape-run${scroll ? ' scrolling' : ''}`} style={{ animationDuration: `${rows.length * 6}s` }}>
          {items}
          {scroll && <span aria-hidden="true">{items}</span>}
        </div>
      </div>
    </div>
  );
}
