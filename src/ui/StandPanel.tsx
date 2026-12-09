/**
 * The "where you stand" panel: one wallet placed on the token's cost-basis map. Shows the
 * position and its P/L, how its buy price ranks against other holders, the selling it would have
 * to get through to break even, and how its entry compares with the best traders.
 */
import { useState, type FormEvent } from 'react';
import type { Analysis } from '../analysis/load.ts';
import type { PositionProgress } from '../analysis/position.ts';
import type { LastAt, Stand } from '../basis/stand.ts';
import { compact, pct, shortDate, signedPct, usd } from './format.ts';
import { basisConfidence, SOURCE_LABEL, standNotes, type BasisConfidence } from './standNotes.ts';
import { parsePrice, type StandView } from './standView.ts';
import { toneClass, withArrow } from './tone.ts';
import type { PositionState } from './usePosition.ts';

export interface StandPanelProps {
  analysis: Analysis;
  state: PositionState;
  view: StandView | null;
  onRetry: () => void;
  manualUsd: number | null;
  onManual: (price: number | null) => void;
}

const CONFIDENCE: Record<BasisConfidence, string> = {
  good: 'High confidence',
  partial: 'Partial history',
  low: 'Low confidence',
  manual: 'Entered by you',
};

export function StandPanel({ analysis: a, state, view, onRetry, manualUsd, onManual }: StandPanelProps) {
  if (state.status === 'idle') return null;
  if (state.status === 'loading') return <PositionLoading progress={state.progress} symbol={a.token.symbol} />;
  if (state.status === 'error') {
    return (
      <div className="error" role="alert">
        {state.message}{' '}
        <button type="button" className="inline" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  if (!view) return null;
  const p = view.position;

  if (view.empty) {
    return (
      <div className="stand-body">
        <div className="banner" role="note">
          <strong>This wallet holds no {a.token.symbol}.</strong>
          <span>
            {p.realizedUsd !== null
              ? `CoinGecko lists it with ${usd(p.realizedUsd)} of realized profit or loss on this token, but it has nothing left to place on the map.`
              : 'There is no position to place on the map. Try another wallet, or another token this wallet holds.'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="stand-body">
      {view.stand ? (
        <StandCards analysis={a} view={view} stand={view.stand} />
      ) : (
        <div className="banner banner-partial" role="note">
          <strong>No buy price found for this wallet</strong>
          <span>
            It holds {compact(p.balance)} {a.token.symbol}, but neither CoinGecko, the trade tape nor its own recent transactions give a price for them. Enter
            what you paid to see where you stand.
          </span>
        </div>
      )}

      <ManualEntry manualUsd={manualUsd} onManual={onManual} prompt={!view.stand} />

      <ul className="stand-notes">
        {standNotes(p, view.stand, a.coverage.knownPct).map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}

function PositionLoading({ progress, symbol }: { progress: PositionProgress | null; symbol: string }) {
  const h = progress?.stage === 'history' ? progress : null;
  const label = h
    ? `Reading its ${symbol} history: transaction ${h.read} of ${h.total}`
    : progress?.stage === 'prices'
      ? 'Pricing each buy from the swap itself or CoinGecko candles…'
      : 'Reading the wallet’s balance and checking CoinGecko’s lists…';
  const width = h ? 15 + (h.read / Math.max(1, h.total)) * 75 : progress?.stage === 'prices' ? 92 : 8;
  return (
    <div className="loading" role="status" aria-live="polite">
      <div className="label">{label}</div>
      <div className="meter" aria-hidden="true">
        <span style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function when(l: LastAt | null): string {
  if (!l) return 'n/a';
  if (l.t !== null) return shortDate(l.t * 1000).replace(/,? \d\d:\d\d UTC$/, '');
  if (l.where === 'below') return 'below the whole 30-day chart';
  if (l.where === 'above') return 'above the whole 30-day chart';
  return 'no chart';
}

function StandCards({ analysis: a, view, stand: s }: { analysis: Analysis; view: StandView; stand: Stand }) {
  const p = view.position;
  const conf = basisConfidence(p);
  const basis = p.avgBuyUsd!;
  const pl = s.pnl;
  const rank = s.rank;
  return (
    <>
      <div className="grid stand-grid">
        <div className="card">
          <div className="label">Your position</div>
          <div className="value">{usd(pl?.valueUsd ?? null)}</div>
          <div className="sub">
            <span className="num">{compact(p.balance)}</span> {a.token.symbol} at an average of <span className="num">{usd(basis)}</span>
          </div>
          <div className="sub">
            <span className={`chip chip-${conf}`}>{CONFIDENCE[conf]}</span>
            {p.source !== 'manual' && ` from ${SOURCE_LABEL[p.source!]}`}
          </div>
        </div>

        <div className="card">
          <div className="label">Unrealized P/L</div>
          <div className={`value ${toneClass(pl?.unrealizedUsd, 0.005)}`}>
            {pl ? withArrow(`${pl.unrealizedUsd < 0 ? '−' : '+'}${usd(Math.abs(pl.unrealizedUsd))}`, pl.unrealizedUsd, 0.005) : 'n/a'}
          </div>
          <div className="sub">
            {pl
              ? pl.underwater
                ? `${signedPct(pl.returnPct)}. Breakeven at ${usd(basis)}, ${signedPct(pl.toBreakeven)} from here`
                : `${signedPct(pl.returnPct)} above your average`
              : ''}
          </div>
          {p.realizedUsd !== null && Math.abs(p.realizedUsd) >= 0.01 && (
            <div className="sub">
              Realized so far: <span className="num">{usd(p.realizedUsd)}</span>
            </div>
          )}
        </div>

        <div className="card">
          <div className="label">You bought lower than</div>
          <div className="value">{rank ? pct(rank.boughtLowerThan) : 'n/a'}</div>
          <div className="sub">
            {rank ? `of other holders' priced supply: they paid more than you. ` : 'No other holder has a known buy price. '}
            {s.vsWaterline !== null && `Your average is ${signedPct(s.vsWaterline)} against the holders' avg entry.`}
          </div>
          <div className="sub">Price was last at your average: {when(s.basisLastAt)}</div>
        </div>

        <div className="card">
          <div className="label">Sellers ahead of you</div>
          <div className="value">{pl?.underwater && s.overhead ? pct(s.overhead.pctOfPriced) : 'None'}</div>
          <div className="sub">
            {pl?.underwater && s.overhead
              ? `of priced supply breaks even before you do (${s.overhead.wallets.toLocaleString('en-US')} wallets). ${
                  s.inWay?.walls.length
                    ? `${s.inWay.walls.length} breakeven ${s.inWay.walls.length === 1 ? 'wall' : 'walls'} in the way: ${s.inWay.walls
                        .map((w) => `${usd(w.priceUsd)} (${signedPct(w.distance)})`)
                        .join(', ')}.`
                    : 'No breakeven wall in the way.'
                }`
              : 'You are above water: no holders need to break even before you do.'}
          </div>
        </div>

        <div className="card">
          <div className="label">Against the best traders</div>
          <div className={`value ${toneClass(s.traders ? -s.traders.vsMedianBasis : null)}`}>{s.traders ? signedPct(s.traders.vsMedianBasis) : 'n/a'}</div>
          <div className="sub">
            {s.traders
              ? `vs the median entry of the ${s.traders.count} most profitable traders (${usd(s.traders.medianBasis)}). ${pct(s.traders.paidMorePct)} of them paid more than you; their median realized profit is ${usd(s.traders.medianRealizedUsd)}.`
              : a.traders === null
                ? 'CoinGecko has no top traders for this token (only tokens created after Sep 2023).'
                : 'None of the listed traders has realized a profit with a known entry.'}
          </div>
        </div>
      </div>
    </>
  );
}

function ManualEntry({ manualUsd, onManual, prompt }: { manualUsd: number | null; onManual: (v: number | null) => void; prompt: boolean }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(prompt);

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = parsePrice(draft);
    setError(v === null);
    if (v !== null) onManual(v);
  }

  if (manualUsd !== null) {
    return (
      <p className="manual">
        Using your entry price of <span className="num">{usd(manualUsd)}</span>.{' '}
        <button type="button" className="inline" onClick={() => onManual(null)}>
          Use the wallet’s own
        </button>
      </p>
    );
  }
  if (!open) {
    return (
      <p className="manual">
        Know your real entry?{' '}
        <button type="button" className="inline" onClick={() => setOpen(true)}>
          Enter it yourself
        </button>
      </p>
    );
  }
  return (
    <form className="manual" onSubmit={submit}>
      <label htmlFor="entry-price">My entry price (USD)</label>
      <input id="entry-price" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="0.00012" inputMode="decimal" autoComplete="off" />
      <button type="submit" className="small">
        Use it
      </button>
      {error && <span className="wallet-error">Enter a price above zero, like 0.00012.</span>}
    </form>
  );
}
