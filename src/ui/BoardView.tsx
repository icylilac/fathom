/**
 * The Underwater Board: trending Solana tokens ranked by how much of their priced supply is
 * underwater. Rows fill in as each token is read; any row opens the token's full view.
 */
import { useEffect, useMemo, useState } from 'react';
import { boardChanges, loadRead, saveRows, storeRead, type BoardChange } from '../board/changes.ts';
import { readyRows, type Entry } from '../board/load.ts';
import { rankRows, SORT_LABELS, SORTS, type SortKey } from '../board/rank.ts';
import type { BoardRow } from '../board/row.ts';
import { boardSummary } from '../board/summary.ts';
import { DURATIONS } from '../board/trending.ts';
import { readBoardQuery, replaceBoardQuery, tokenHref, type BoardQuery } from './boardUrl.ts';
import {
  AGE_LABELS,
  AGES,
  CAP_LABELS,
  CAPS,
  coverageLabel,
  filtersActive,
  headline,
  NO_FILTERS,
  passesFilters,
  poolAge,
  windowLabel,
  type BoardFilters,
} from './boardView.ts';
import { ago, finePct, pct, signedPct, usd } from './format.ts';
import { toneClass, withArrow } from './tone.ts';
import { Skeleton } from './Skeleton.tsx';
import { Term } from './Term.tsx';
import { UpdatedAgo } from './UpdatedAgo.tsx';
import { WatchButton } from './WatchButton.tsx';
import { boardProgress, useBoard } from './useBoard.ts';

export function BoardView() {
  const [query, setQueryState] = useState<BoardQuery>(() => readBoardQuery(window.location.search));
  const [attempt, setAttempt] = useState(0);
  const state = useBoard(query.duration, attempt);
  const setQuery = (next: Partial<BoardQuery>) => {
    const q = { ...query, ...next };
    setQueryState(q);
    replaceBoardQuery(q);
  };

  useEffect(() => {
    // A shared link should read as the board in the tab and in history.
    const before = document.title;
    document.title = `Underwater Board, trending over ${query.duration} · Fathom`;
    return () => {
      document.title = before;
    };
  }, [query.duration]);

  // "What changed": when a read finishes, compare it with the last one saved for this window, then save it.
  const [feed, setFeed] = useState<{ changes: BoardChange[]; since: number | null } | null>(null);
  useEffect(() => {
    if (state.status !== 'done') return;
    const storage = typeof localStorage === 'undefined' ? null : localStorage;
    const prev = loadRead(storage, query.duration);
    const now = saveRows(rankRows(readyRows(state.entries), { sort: 'underwater' }), state.readAt);
    setFeed({ changes: boardChanges(prev, now), since: prev?.at ?? null });
    storeRead(storage, query.duration, now);
  }, [state, query.duration]);

  const entries = useMemo<readonly Entry[]>(() => (state.status === 'reading' || state.status === 'done' ? state.entries : []), [state]);
  const ready = useMemo(() => readyRows(entries), [entries]);
  const ranked = useMemo(() => rankRows(ready, { sort: query.sort, hideLow: query.hideLow }), [ready, query.sort, query.hideLow]);
  const rows = useMemo(() => ranked.filter((r) => passesFilters(r, query.filters)), [ranked, query.filters]);
  const filtered = ranked.length - rows.length;
  const setFilters = (f: Partial<BoardFilters>) => setQuery({ filters: { ...query.filters, ...f } });
  const summary = useMemo(() => boardSummary(ready), [ready]);
  const head = headline(summary);
  const waiting = entries.filter((e) => e.status !== 'ready');
  const hidden = ready.length - ranked.length;
  const progress = boardProgress(entries);

  return (
    <section className="board">
      <header className="board-head">
        <h1>The Underwater Board</h1>
        <p>
          The Solana tokens trending over {windowLabel(query.duration)}, ranked by how much of their supply is held above today&apos;s price. Each one is read
          from its holders, its top traders and its latest trades.
        </p>
      </header>

      <div className="board-controls">
        <div className="toggle" role="group" aria-label="Trending window">
          {DURATIONS.map((d) => (
            <button key={d} type="button" aria-pressed={query.duration === d} onClick={() => setQuery({ duration: d })}>
              {d}
            </button>
          ))}
        </div>
        <label className="board-sort">
          <span>Sort</span>
          <select value={query.sort} onChange={(e) => setQuery({ sort: e.target.value as SortKey })}>
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {SORT_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="board-check">
          <input type="checkbox" checked={query.hideLow} onChange={(e) => setQuery({ hideLow: e.target.checked })} />
          Hide thin coverage
        </label>
      </div>

      <div className="board-controls board-filters" role="group" aria-label="Filters">
        <label className="board-sort">
          <span>Pool age</span>
          <select value={query.filters.age} onChange={(e) => setFilters({ age: e.target.value as BoardFilters['age'] })}>
            {AGES.map((a) => (
              <option key={a} value={a}>
                {AGE_LABELS[a]}
              </option>
            ))}
          </select>
        </label>
        <label className="board-sort">
          <span>Market cap</span>
          <select value={query.filters.cap} onChange={(e) => setFilters({ cap: e.target.value as BoardFilters['cap'] })}>
            {CAPS.map((c) => (
              <option key={c} value={c}>
                {CAP_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="board-check">
          <input type="checkbox" checked={query.filters.nearWall} onChange={(e) => setFilters({ nearWall: e.target.checked })} />
          Near a wall (within 20%)
        </label>
        <label className="board-check">
          <input type="checkbox" checked={query.filters.goodOnly} onChange={(e) => setFilters({ goodOnly: e.target.checked })} />
          Good coverage only
        </label>
        {filtersActive(query.filters) > 0 && (
          <button type="button" className="inline" onClick={() => setQuery({ filters: NO_FILTERS })}>
            Clear filters
          </button>
        )}
      </div>

      {state.status === 'listing' && <Skeleton label="Reading the trending list" progress={5} shapes={[['line'], ['rows', 8]]} />}

      {state.status === 'error' && (
        <div className="error" role="alert">
          {state.message}{' '}
          <button type="button" className="inline" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}

      {head && (
        <div className="board-headline">
          <strong>{head.title}</strong>
          {head.sub && <span>{head.sub}</span>}
        </div>
      )}

      {state.status === 'reading' && (
        <div className="loading" role="status" aria-live="polite">
          <div className="label">
            Reading {progress.total} trending tokens: {progress.done} done
          </div>
          <div className="meter" aria-hidden="true">
            <span style={{ width: `${Math.max(5, (progress.done / Math.max(1, progress.total)) * 100)}%` }} />
          </div>
        </div>
      )}

      {state.status === 'done' && <UpdatedAgo at={state.readAt} onRefresh={() => setAttempt((n) => n + 1)} />}

      {feed && state.status === 'done' && <ChangeFeed feed={feed} />}

      {entries.length > 0 && (
        <div className="table-card board-table-wrap">
          <table className="walls-table board-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Token</th>
                <th scope="col">
                  <Term slug="underwater" />
                </th>
                <th scope="col">Price</th>
                <th scope="col">
                  <Term slug="avg-entry" />
                </th>
                <th scope="col">vs avg entry</th>
                <th scope="col">
                  <Term slug="breakeven-wall">Next wall</Term>
                </th>
                <th scope="col">
                  <Term slug="coverage" />
                </th>
                <th scope="col">24h</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <Row key={r.token.mint} row={r} place={i + 1} />
              ))}
              {waiting.map((e) => (
                <tr key={e.token.mint} className="board-waiting">
                  <td />
                  <td>
                    <TokenCell entry={e} />
                  </td>
                  <td colSpan={7} className="muted">
                    {e.status === 'pending' ? (
                      <span className="sk sk-cell" aria-label="Reading" />
                    ) : (
                      `Couldn't read this one${e.httpStatus ? ` (CoinGecko ${e.httpStatus})` : ''}.`
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered > 0 && (
            <p className="note">
              {filtered} {filtered === 1 ? 'token doesn’t' : 'tokens don’t'} match the filters.{' '}
              <button type="button" className="inline" onClick={() => setQuery({ filters: NO_FILTERS })}>
                Show all
              </button>
            </p>
          )}
          {hidden > 0 && (
            <p className="note">
              {hidden} {hidden === 1 ? 'token is' : 'tokens are'} hidden because too little of {hidden === 1 ? 'its' : 'their'} supply has a known buy price.
            </p>
          )}
        </div>
      )}

      <div className="table-card notes">
        <h3>How the board is read</h3>
        <ul>
          <li>
            <strong>Underwater</strong> is the share of the priced supply whose holders paid more than today&apos;s price. The <strong>avg entry</strong> is
            what holders paid on average, and <strong>vs avg entry</strong> is how far the price is from it.
          </li>
          <li>
            <strong>Next wall</strong> is the nearest price above today&apos;s where a cluster of underwater holders would get their money back, so sellers tend
            to wait there.
          </li>
          <li>
            <strong>Coverage</strong> is how much of the supply has a known buy price. Tokens with thin coverage (under 8%) sink to the bottom, whatever their
            numbers, so a sliver of supply can&apos;t top the board.
          </li>
          <li>
            The board is a quick read: each token&apos;s latest 500 trades over $10, plus CoinGecko&apos;s top 40 holders and top 50 traders. Open a token for
            the full read, with 2,500 trades, the chart, your own position and the cheapest exit.
          </li>
        </ul>
      </div>
    </section>
  );
}

function TokenCell({ entry }: { entry: Pick<Entry, 'token'> }) {
  const t = entry.token;
  const age = poolAge(t.pool.createdAt);
  return (
    <a className="board-token" href={tokenHref(t.mint)}>
      {t.image ? <img src={t.image} alt="" width={28} height={28} loading="lazy" /> : <span className="board-dot" aria-hidden="true" />}
      <span>
        <span className="board-symbol">{t.symbol}</span>
        <span className="muted">
          {t.name}
          {age ? ` · pool ${age} old` : ''}
        </span>
      </span>
    </a>
  );
}

function Row({ row: r, place }: { row: BoardRow; place: number }) {
  const thin = r.confidence === 'low';
  const change = r.token.change.h24;
  return (
    <tr
      className={['board-row', thin ? 'board-thin' : '', !thin && place <= 3 ? `podium podium-${place}` : ''].filter(Boolean).join(' ')}
      // The whole row opens the token; links and buttons inside it keep their own job. Keyboard
      // users reach the same place through the token's link.
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a, button')) return;
        if (window.getSelection()?.toString()) return;
        window.location.assign(tokenHref(r.token.mint));
      }}
    >
      <td>
        <span className="place num">{place}</span>
      </td>
      <td>
        <span className="board-token-cell">
          <TokenCell entry={r} />
          <WatchButton compact token={{ mint: r.token.mint, symbol: r.token.symbol, name: r.token.name, image: r.token.image, priceUsd: r.priceUsd }} />
        </span>
      </td>
      <td>
        <span className="board-under">
          <span className="strength" aria-hidden="true">
            <span style={{ width: `${Math.min(100, r.underwaterPct ?? 0)}%` }} />
          </span>
          {pct(r.underwaterPct)}
        </span>
      </td>
      <td>{usd(r.priceUsd)}</td>
      <td>{usd(r.waterlineUsd)}</td>
      <td className={toneClass(r.gap)}>{withArrow(signedPct(r.gap), r.gap)}</td>
      <td>{r.wall ? `${usd(r.wall.priceUsd)} (${finePct(r.wall.distance)})` : <span className="muted">None</span>}</td>
      <td>
        <span
          className={`chip chip-${r.confidence === 'good' ? 'good' : thin ? 'low' : 'partial'}`}
          title={`${pct(r.knownPct)} of supply has a known buy price`}
        >
          {coverageLabel(r.confidence)} · {pct(r.knownPct)}
        </span>
      </td>
      <td className={toneClass(change === null ? null : change / 100)}>{change === null ? 'n/a' : withArrow(signedPct(change / 100), change / 100)}</td>
    </tr>
  );
}

const CHANGE_MARK: Record<BoardChange['kind'], string> = { wall: '◆', new: '+', up: '▲', down: '▼', underwater: '≈', gone: '−' };

function ChangeFeed({ feed }: { feed: { changes: BoardChange[]; since: number | null } }) {
  return (
    <section className="change-feed" aria-labelledby="changes-title">
      <h3 id="changes-title">What changed{feed.since !== null && <span className="muted"> since your last look, {ago(feed.since)}</span>}</h3>
      {feed.since === null ? (
        <p className="note">This is your first look at this window. Next time, this shows what moved since.</p>
      ) : feed.changes.length === 0 ? (
        <p className="note">Nothing big: the same tokens, in about the same places.</p>
      ) : (
        <ul>
          {feed.changes.map((c) => (
            <li key={`${c.kind}-${c.mint}`} className={`change-${c.kind}`}>
              <span className="change-mark" aria-hidden="true">
                {CHANGE_MARK[c.kind]}
              </span>
              {c.kind === 'gone' ? c.text : <a href={tokenHref(c.mint)}>{c.text}</a>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
