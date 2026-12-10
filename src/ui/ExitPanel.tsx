/**
 * The cheapest exit: every pool that trades the token, quoted at one trade size, cheapest first,
 * with the best split across pools when splitting pays. Selling is the default; buying uses the
 * same quotes from the other side.
 */
import { useMemo, useState, type FormEvent } from 'react';
import type { PoolKind } from '../exit/fees.ts';
import { planExit } from '../exit/plan.ts';
import type { PoolQuote, Side } from '../exit/quote.ts';
import { CostCurve } from './CostCurve.tsx';
import { finePct, usd, usdShort } from './format.ts';
import { Skeleton } from './Skeleton.tsx';
import { Term } from './Term.tsx';
import { toneClass, withArrow } from './tone.ts';
import { readExit, replaceExit } from './exitUrl.ts';
import { shareOfPosition, sizeToSlider, sliderMax, SLIDER_STEPS, snapSize } from './sizeSlider.ts';
import { afterCosts, DEFAULT_SIZE_USD, exitHeadline, exitNotes, FLAG_LABEL, parseSize, poolLabel, SIZE_PRESETS, sizeLabel, splitWorthIt } from './exitView.ts';
import type { PoolsState } from './usePools.ts';

export interface ExitPanelProps {
  symbol: string;
  priceUsd: number | null;
  state: PoolsState;
  onRetry: () => void;
  /** The chosen wallet's whole position in USD, offered as a size when there is one. */
  positionUsd: number | null;
  /** The chosen wallet's average buy price (or the one typed in), to measure a sell against. */
  basisUsd: number | null;
}

const KIND: Record<PoolKind, string> = {
  'constant-product': 'constant product',
  concentrated: 'concentrated',
  bins: 'bins',
  'market-maker': 'market maker',
  launchpad: 'launchpad',
  unknown: 'unknown type',
};

export function ExitPanel({ symbol, priceUsd, state, onRetry, positionUsd, basisUsd }: ExitPanelProps) {
  const [params, setParams] = useState(() => readExit(window.location.search));
  const side = params.side;
  const sizeUsd = params.sizeUsd ?? DEFAULT_SIZE_USD;
  const update = (next: { side?: Side; sizeUsd?: number | null }) => {
    const p = { ...params, ...next };
    setParams(p);
    replaceExit(p);
  };

  const plan = useMemo(() => (state.status === 'ready' ? planExit(state.pools, side, sizeUsd, priceUsd) : null), [state, side, sizeUsd, priceUsd]);

  return (
    <section className="exit" id="exit" aria-labelledby="exit-title">
      <div className="exit-head">
        <h3 id="exit-title">
          <Term slug="cheapest-exit">The cheapest {side === 'sell' ? 'exit' : 'entry'}</Term>
        </h3>
        <div className="toggle" role="group" aria-label="Sell or buy">
          {(['sell', 'buy'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={side === s} onClick={() => update({ side: s })}>
              {s === 'sell' ? 'Sell' : 'Buy'}
            </button>
          ))}
        </div>
      </div>

      <SizePicker sizeUsd={sizeUsd} positionUsd={side === 'sell' ? positionUsd : null} onSize={(n) => update({ sizeUsd: n === DEFAULT_SIZE_USD ? null : n })} />
      {state.status === 'ready' && (
        <CostCurve pools={state.pools} side={side} priceUsd={priceUsd} maxUsd={sliderMax(side === 'sell' ? positionUsd : null)} sizeUsd={sizeUsd} />
      )}

      {state.status === 'loading' && <Skeleton label={`Reading every pool that trades ${symbol}`} shapes={[['line'], ['rows', 4]]} />}
      {state.status === 'error' && (
        <div className="error" role="alert">
          {state.message}{' '}
          <button type="button" className="inline" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}
      {state.status === 'ready' && !plan && <p className="note">CoinGecko has no price for {symbol}, so there is nothing to compare the pools against.</p>}
      {plan && <ExitBody plan={plan} symbol={symbol} basisUsd={basisUsd} />}
    </section>
  );
}

function SizePicker({ sizeUsd, positionUsd, onSize }: { sizeUsd: number; positionUsd: number | null; onSize: (n: number) => void }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const custom = !SIZE_PRESETS.includes(sizeUsd as (typeof SIZE_PRESETS)[number]) && sizeUsd !== positionUsd;

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseSize(draft);
    setError(n === null);
    if (n !== null) {
      onSize(n);
      setDraft('');
    }
  }

  const max = sliderMax(positionUsd);
  const marks = [...SIZE_PRESETS, ...(positionUsd !== null ? [positionUsd] : [])];
  const share = shareOfPosition(sizeUsd, positionUsd);

  return (
    <form className="sizes" onSubmit={submit}>
      <div className="size-slider">
        <label htmlFor="exit-slider">
          <span className="muted">Size</span> <strong className="num">{sizeLabel(sizeUsd)}</strong>
          {share !== null && <span className="muted"> · {Math.round(share * 100)}% of your position</span>}
        </label>
        <input
          id="exit-slider"
          type="range"
          min={0}
          max={SLIDER_STEPS}
          step={1}
          value={sizeToSlider(sizeUsd, max)}
          onChange={(e) => onSize(snapSize(Number(e.target.value), marks, max))}
          aria-valuetext={sizeLabel(sizeUsd)}
        />
        <div className="size-ticks" aria-hidden="true">
          {marks.map((m) => (
            <span key={m} style={{ left: `${(sizeToSlider(m, max) / SLIDER_STEPS) * 100}%` }} />
          ))}
        </div>
      </div>
      {SIZE_PRESETS.map((n) => (
        <button key={n} type="button" className="size" aria-pressed={sizeUsd === n} onClick={() => onSize(n)}>
          {sizeLabel(n)}
        </button>
      ))}
      {positionUsd !== null && (
        <button type="button" className="size" aria-pressed={sizeUsd === positionUsd} onClick={() => onSize(positionUsd)}>
          Your position · {sizeLabel(positionUsd)}
        </button>
      )}
      {custom && (
        <button type="button" className="size" aria-pressed>
          {sizeLabel(sizeUsd)}
        </button>
      )}
      <label htmlFor="exit-size" className="sr-only">
        Other size in USD
      </label>
      <input id="exit-size" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Other, e.g. 25k" inputMode="decimal" autoComplete="off" />
      {error && <span className="wallet-error">Enter a dollar amount above zero, like 2500 or 25k.</span>}
    </form>
  );
}

/** Rows shown before "Show all": past the first few, pools are usually too thin to matter at any size. */
const VISIBLE_ROWS = 5;

function ExitBody({ plan, symbol, basisUsd }: { plan: NonNullable<ReturnType<typeof planExit>>; symbol: string; basisUsd: number | null }) {
  const s = plan.split;
  const [all, setAll] = useState(false);
  const rows = all ? plan.ranked : plan.ranked.slice(0, VISIBLE_ROWS);
  const mine = afterCosts(plan, basisUsd);
  return (
    <>
      <p className="exit-headline">{exitHeadline(plan, symbol)}</p>
      {splitWorthIt(plan) && s && (
        <p className="exit-split">
          <strong>Split it:</strong> {s.legs.map((l) => `${Math.round(l.share * 100)}% ${poolLabel(l.pool, symbol)}`).join(' + ')} gets about{' '}
          <span className="num">{usd(s.outUsd)}</span>, <span className="num">{usd(s.gainUsd)}</span> more than the cheapest single pool (
          <span className="num">{finePct(-s.cost)}</span> against the market price).
        </p>
      )}

      {mine && (
        <p className="exit-mine">
          Against your average of <span className="num">{usd(basisUsd)}</span>, this sell would{' '}
          {mine.realizedUsd >= 0 ? 'realize a profit of' : 'lock in a loss of'}{' '}
          <span className={toneClass(mine.realizedUsd, 0.005)}>{withArrow(usd(Math.abs(mine.realizedUsd)), mine.realizedUsd, 0.005)}</span>. Counting exit
          costs, the price has to be <span className="num">{finePct(mine.breakevenUsd / basisUsd! - 1).replace(/^\+/, '')}</span> above your average to break
          even.
        </p>
      )}

      {plan.ranked.length > 0 && (
        <div className="exit-table-wrap">
          <table className="walls-table exit-table">
            <thead>
              <tr>
                <th scope="col">Pool</th>
                <th scope="col">Pool price</th>
                <th scope="col">Fee</th>
                <th scope="col">
                  <Term slug="price-impact" />
                </th>
                <th scope="col">You get</th>
                <th scope="col">
                  <Term slug="all-in-cost" />
                </th>
                <th scope="col">Reserves</th>
                <th scope="col">Takes before 2% impact</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((q, i) => (
                <QuoteRow key={q.pool.address} q={q} symbol={symbol} best={i === 0} />
              ))}
            </tbody>
          </table>
          {plan.ranked.length > VISIBLE_ROWS && (
            <button type="button" className="inline show-all" onClick={() => setAll((v) => !v)} aria-expanded={all}>
              {all ? 'Show the cheapest five' : `Show all ${plan.ranked.length} ranked pools`}
            </button>
          )}
        </div>
      )}

      {plan.excluded.length > 0 && (
        <details className="exit-excluded">
          <summary>
            {plan.excluded.length} more {plan.excluded.length === 1 ? 'pool' : 'pools'} not ranked
          </summary>
          <ul>
            {plan.excluded.map((q) => (
              <li key={q.pool.address}>
                {poolLabel(q.pool, symbol)}: <span className="num">{usdShort(q.pool.reserveUsd)}</span> reserves, price{' '}
                <span className="num">{finePct(q.vsMarket)}</span> ({q.flags.map((f) => FLAG_LABEL[f]).join(', ')})
              </li>
            ))}
          </ul>
        </details>
      )}

      <ul className="stand-notes">
        {exitNotes(plan).map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </>
  );
}

function QuoteRow({ q, symbol, best }: { q: PoolQuote; symbol: string; best: boolean }) {
  return (
    <tr className={best ? 'best' : undefined}>
      <td>
        <span className="pool-name">
          {poolLabel(q.pool, symbol)}
          {best && <span className="chip chip-good">Cheapest</span>}
        </span>
        <span className="muted">
          {KIND[q.fee.kind]}
          {q.flags.includes('thin') && ` · ${FLAG_LABEL.thin}`}
        </span>
      </td>
      <td>{finePct(q.vsMarket)}</td>
      <td title={q.fee.known ? 'From the pool name' : "The dex's usual fee, assumed"}>
        {(q.fee.fee * 100).toFixed(2)}%{q.fee.known ? '' : '*'}
      </td>
      <td>{finePct(-q.impact)}</td>
      <td>{usd(q.outUsd)}</td>
      <td className={toneClass(-q.cost)}>{withArrow(finePct(-q.cost), -q.cost)}</td>
      <td>{usdShort(q.pool.reserveUsd)}</td>
      <td>{usdShort(q.depth2Usd)}</td>
    </tr>
  );
}
