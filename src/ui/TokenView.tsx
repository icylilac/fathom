/**
 * The token view: where holders bought, how much of the supply is underwater, and the price
 * levels where they get back to even.
 */
import { useEffect, useMemo, useState } from 'react';
import type { Analysis, Progress } from '../analysis/load.ts';
import type { Wall } from '../basis/walls.ts';
import { compact, pct, signedPct, usd } from './format.ts';
import { AlertsPanel } from './AlertsPanel.tsx';
import { Change } from './Change.tsx';
import { ExitPanel } from './ExitPanel.tsx';
import { positionSizeUsd } from './exitView.ts';
import { candlesInRange, CHART_RANGES, type ChartRange } from './chartModel.ts';
import { coverageBanner, dataNotes } from './notes.ts';
import { PriceChart } from './PriceChart.tsx';
import { SectionBar } from './SectionBar.tsx';
import { ShareCard } from './ShareCard.tsx';
import { postText } from '../share/card.ts';
import { tone } from './tone.ts';
import { Skeleton } from './Skeleton.tsx';
import { SnapshotPanel } from './SnapshotPanel.tsx';
import { StandPanel } from './StandPanel.tsx';
import { standView } from './standView.ts';
import { Term } from './Term.tsx';
import { TokenIcon } from './TokenIcon.tsx';
import { outsideLinks, tokenFacts } from './tokenFacts.ts';
import { CopyAddress } from './CopyAddress.tsx';
import { UpdatedAgo } from './UpdatedAgo.tsx';
import { WatchButton } from './WatchButton.tsx';
import { recentStore } from '../search/useRecent.ts';
import { useWatched, watchStore } from '../watch/useWatchlist.ts';
import { whatIfJumps } from './whatIf.ts';
import { WhatIfPanel } from './WhatIfPanel.tsx';
import { readAt as readWhatIf, replaceAt } from './whatIfUrl.ts';
import { useAnalysis } from './useAnalysis.ts';
import { usePools, type PoolsState } from './usePools.ts';
import { usePosition } from './usePosition.ts';
import { useChosenWallet } from '../wallet/chosen.ts';
import { openWalletPicker } from './walletPicker.ts';
import { replaceWallet } from './walletUrl.ts';
import { tokenHref } from './tokenUrl.ts';

export interface TokenViewProps {
  mint: string;
  onBack: () => void;
  /** Where the back link goes, in words. Default: the home page's search. */
  backLabel?: string;
}

export function TokenView({ mint, onBack, backLabel = 'Search another token' }: TokenViewProps) {
  const [attempt, setAttempt] = useState(0);
  const state = useAnalysis(mint, attempt);
  // One extra call, started with the analysis so the exit panel is ready when the rest is.
  const [poolsAttempt, setPoolsAttempt] = useState(0);
  const pools = usePools(mint, poolsAttempt);

  return (
    <section className="token-view">
      <button type="button" className="back" onClick={onBack}>
        ← {backLabel}
      </button>

      {state.status === 'loading' && <Loading progress={state.progress} />}

      {state.status === 'error' && (
        <div className="error" role="alert">
          {state.message}{' '}
          <button type="button" className="inline" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}

      {state.status === 'ready' && (
        <Ready
          analysis={state.analysis}
          readAt={state.readAt}
          onRefresh={() => {
            setAttempt((n) => n + 1);
            setPoolsAttempt((n) => n + 1);
          }}
          pools={pools}
          onPoolsRetry={() => setPoolsAttempt((n) => n + 1)}
        />
      )}
    </section>
  );
}

function Loading({ progress }: { progress: Progress | null }) {
  const tape = progress?.stage === 'tape' ? progress : null;
  return (
    <Skeleton
      label={
        tape
          ? `Reading the trade tape: page ${tape.pages} of up to ${tape.maxPages}, ${tape.trades.toLocaleString('en-US')} trades so far`
          : 'Reading price, holders and traders'
      }
      progress={tape ? 10 + (tape.pages / tape.maxPages) * 90 : 5}
      shapes={[['line'], ['cards', 4], ['chart']]}
    />
  );
}

interface ReadyProps {
  analysis: Analysis;
  /** When the analysis was read, for "Updated 12s ago". */
  readAt: number;
  onRefresh: () => void;
  pools: PoolsState;
  onPoolsRetry: () => void;
}

function Ready({ analysis: a, readAt, onRefresh, pools, onPoolsRetry }: ReadyProps) {
  // A linked `&wallet=` opens read-only; a connected wallet is written back so the view can be shared.
  const [chosen] = useChosenWallet();
  const [attempt, setAttempt] = useState(0);
  // A typed entry price belongs to the wallet it was typed for: picking another one drops it.
  const [manual, setManual] = useState<{ address: string | null; usd: number } | null>(null);
  const manualUsd = manual && manual.address === (chosen?.address ?? null) ? manual.usd : null;
  const setManualUsd = (usd: number | null) => setManual(usd === null ? null : { address: chosen?.address ?? null, usd });
  useEffect(() => {
    // The chosen wallet goes into the link, so this view can be shared as it stands.
    replaceWallet(chosen?.address ?? null);
  }, [chosen?.address]);
  const position = usePosition(a, chosen?.address ?? null, attempt);
  const view = useMemo(() => (position.status === 'ready' ? standView(a, position.position, manualUsd) : null), [a, position, manualUsd]);
  const w = a.waterline;
  const nearest = a.walls[0];
  // The what-if price lives in the link as at=, so a "what if it got here" view can be shared.
  const [whatIfUsd, setWhatIfState] = useState(() => readWhatIf(window.location.search));
  const setWhatIf = (p: number | null) => {
    setWhatIfState(p);
    replaceAt(p);
  };
  const youBasis = view && !view.empty && view.position.avgBuyUsd !== null && view.position.avgBuyUsd > 0 ? view.position.avgBuyUsd : null;
  const you = useMemo(() => (view && youBasis !== null ? { balance: view.position.balance, basisUsd: youBasis } : null), [view, youBasis]);
  const [range, setRange] = useState<ChartRange>('30d');
  const candles = useMemo(() => candlesInRange(a.candles, range), [a.candles, range]);
  const snaps = whatIfJumps(a.token.priceUsd, w.priceUsd, a.walls, youBasis).map((j) => ({ priceUsd: j.priceUsd, label: j.label }));
  const banner = coverageBanner(a);
  const watched = useWatched(a.token.address);
  useEffect(() => {
    if (!watched) return;
    // A watched token remembers this read, for the watchlist's "vs avg entry" and its alerts.
    const next = a.walls.find((x) => x.distance > 0);
    watchStore().noteRead(a.token.address, {
      at: readAt,
      avgEntryUsd: a.waterline.priceUsd,
      nextWallUsd: next?.priceUsd ?? null,
      underwaterPct: a.waterline.underwaterPct,
    });
  }, [a, readAt, watched]);
  useEffect(() => {
    // However the token was reached (search, board, a shared link), it's now a recent one.
    recentStore().note({ mint: a.token.address, symbol: a.token.symbol, name: a.token.name, image: a.token.image });
  }, [a.token.address, a.token.symbol, a.token.name, a.token.image]);
  useEffect(() => {
    const before = document.title;
    document.title = `${a.token.symbol}: holders' avg entry and breakeven walls · Fathom`;
    return () => {
      document.title = before;
    };
  }, [a.token.symbol]);
  return (
    <>
      <header className="token-head">
        <div className="token-title">
          <TokenIcon image={a.token.image} symbol={a.token.symbol} size={48} />
          <h2>
            {a.token.name} <span className="symbol">{a.token.symbol}</span>
          </h2>
          <WatchButton token={{ mint: a.token.address, symbol: a.token.symbol, name: a.token.name, image: a.token.image, priceUsd: a.token.priceUsd }} />
          <div className="token-share">
            <ShareCard
              text={postText(a.token.symbol, pct(w.underwaterPct), usd(w.priceUsd))}
              model={{
                eyebrow: "Holders' avg entry · Solana",
                title: a.token.name,
                symbol: a.token.symbol,
                price: usd(a.token.priceUsd),
                stats: [
                  { label: 'Avg entry', value: usd(w.priceUsd), tone: null },
                  { label: 'Underwater', value: pct(w.underwaterPct), tone: (w.underwaterPct ?? 0) >= 50 ? 'down' : 'up' },
                  { label: 'Vs avg entry', value: signedPct(w.gap), tone: tone(w.gap) === 'up' ? 'up' : tone(w.gap) === 'down' ? 'down' : null },
                ],
                line: nearest ? `Next breakeven wall ${usd(nearest.priceUsd)}, ${signedPct(nearest.distance)} away.` : 'No breakeven wall above the price.',
                url: `${window.location.origin}${tokenHref(a.token.address)}`,
              }}
            />
          </div>
        </div>
        <div className="token-price">
          <div className="price">{usd(a.token.priceUsd)}</div>
          <UpdatedAgo at={readAt} onRefresh={onRefresh} />
        </div>
        <div className="token-facts">
          {tokenFacts(a.token).map((f) => (
            <span key={f.label} className="fact" title={f.title}>
              <small>{f.label}</small>
              <span className="num">{f.value}</span>
            </span>
          ))}
          <span className="fact">
            <small>Token</small>
            <CopyAddress address={a.token.address} label="token address" />
          </span>
          <span className="fact-links">
            {outsideLinks(a.token.address).map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
                {l.label} ↗
              </a>
            ))}
          </span>
        </div>
      </header>

      <SectionBar />

      {banner && (
        <div className={`banner banner-${banner.level}`} role="note">
          <strong>{banner.title}</strong>
          <span>{banner.body}</span>
        </div>
      )}

      <div className="token-main" id="overview">
        <div className="token-chart-col">
          <div className="chart-card">
            <div className="chart-head">
              <div className="toggle" role="group" aria-label="Chart range">
                {CHART_RANGES.map((r) => (
                  <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                    {r.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <PriceChart
              days={range === '7d' ? 7 : 30}
              candles={candles}
              priceUsd={a.token.priceUsd}
              waterlineUsd={w.priceUsd}
              walls={a.walls}
              profile={a.profile}
              youUsd={view && !view.empty ? view.position.avgBuyUsd : null}
              whatIfUsd={whatIfUsd}
              onWhatIf={setWhatIf}
              snaps={snaps}
            />
          </div>

          <WhatIfPanel analysis={a} whatIfUsd={whatIfUsd} onWhatIf={setWhatIf} you={you} />
          <AlertsPanel
            mint={a.token.address}
            symbol={a.token.symbol}
            priceUsd={a.token.priceUsd}
            avgEntryUsd={w.priceUsd}
            nextWallUsd={a.walls.find((x) => x.distance > 0)?.priceUsd ?? null}
            youBasisUsd={youBasis}
          />
        </div>
        <aside className="grid token-rail" aria-label="Key numbers">
          <div className="card">
            <div className="label">
              <Term slug="avg-entry">Holders&apos; avg entry</Term>
            </div>
            <div className="value">{usd(w.priceUsd)}</div>
            <div className="sub">
              {w.gap === null ? (
                'No priced holders yet'
              ) : (
                <>
                  Price is <Change ratio={w.gap} /> vs the avg entry
                </>
              )}
            </div>
          </div>
          <div className="card">
            <div className="label">
              <Term slug="underwater" />
            </div>
            <div className="value">{pct(w.underwaterPct)}</div>
            <div className="sub">of priced supply; at least {pct(w.underwaterSupplyPct)} of all supply</div>
          </div>
          <div className="card">
            <div className="label">
              <Term slug="breakeven-wall">Nearest breakeven wall</Term>
            </div>
            <div className="value">{nearest ? usd(nearest.priceUsd) : 'None'}</div>
            <div className="sub">
              {nearest ? `${signedPct(nearest.distance)} away, ${pct(nearest.share * 100)} of underwater supply` : 'No cluster of underwater holders'}
            </div>
          </div>
          <div className="card">
            <div className="label">
              <Term slug="coverage">Supply with a known buy price</Term>
            </div>
            <div className="value">{pct(a.coverage.knownPct)}</div>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${Math.min(100, a.coverage.knownPct ?? 0)}%` }} />
            </div>
            <div className="sub">Confidence: {a.confidence}</div>
          </div>
        </aside>
      </div>

      <section className="stand" id="stand" aria-labelledby="stand-title">
        <div className="stand-head">
          <h3 id="stand-title">
            <Term slug="where-you-stand" />
          </h3>
        </div>
        {!chosen && (
          <p className="note">
            Connect a wallet, or paste any address, to see your position on this map: what you paid against other holders, how far you are from breaking even,
            and how your entry compares with the best traders. Fathom only reads the public address.{' '}
            <button type="button" className="inline" onClick={() => openWalletPicker()}>
              Choose a wallet
            </button>
          </p>
        )}
        <StandPanel analysis={a} state={position} view={view} onRetry={() => setAttempt((n) => n + 1)} manualUsd={manualUsd} onManual={setManualUsd} />
      </section>

      <ExitPanel
        symbol={a.token.symbol}
        priceUsd={a.token.priceUsd}
        state={pools}
        onRetry={onPoolsRetry}
        positionUsd={position.status === 'ready' ? positionSizeUsd(position.position.balance, a.token.priceUsd) : null}
        basisUsd={view && !view.empty ? view.position.avgBuyUsd : null}
      />

      <WallTable walls={a.walls} />

      <SnapshotPanel analysis={a} chosen={chosen} position={position} basisUsd={view && !view.empty ? view.position.avgBuyUsd : null} />

      <div className="table-card notes" id="notes">
        <h3>Where these numbers come from</h3>
        <ul>
          {dataNotes(a).map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
    </>
  );
}

function WallTable({ walls }: { walls: readonly Wall[] }) {
  if (!walls.length) return null;
  return (
    <div className="table-card" id="walls">
      <h3>Breakeven walls</h3>
      <table className="walls-table">
        <thead>
          <tr>
            <th scope="col">Price</th>
            <th scope="col">From here</th>
            <th scope="col">Underwater supply</th>
            <th scope="col">All supply</th>
            <th scope="col">Tokens</th>
            <th scope="col">Wallets</th>
            <th scope="col">Strength</th>
          </tr>
        </thead>
        <tbody>
          {walls.map((wall) => (
            <tr key={wall.priceUsd}>
              <td>{usd(wall.priceUsd)}</td>
              <td>{signedPct(wall.distance)}</td>
              <td>{pct(wall.share * 100)}</td>
              <td>{pct(wall.supplyPct)}</td>
              <td>{compact(wall.amount)}</td>
              <td>{wall.holders}</td>
              <td>
                <span className="strength" aria-label={`${Math.round(wall.strength * 100)} out of 100`}>
                  <span style={{ width: `${wall.strength * 100}%` }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        A wall is a cluster of holders who bought above today&apos;s price. If the price climbs back to it, they break even, and many sell there.
      </p>
    </div>
  );
}
