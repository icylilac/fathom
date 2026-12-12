/**
 * /portfolio: every token the chosen wallet holds, valued, and the top few by value read in
 * full: what you paid, your P/L, how you rank against the other holders, and where each token
 * sits against its holders' avg entry and next wall. Capped to save CoinGecko credits.
 */
import { useEffect, useState } from 'react';
import { portfolioTotals, type PortfolioRow } from '../portfolio/row.ts';
import { usePortfolio, type RowState } from '../portfolio/usePortfolio.ts';
import { shortAddress } from '../solana/address.ts';
import { useChosenWallet } from '../wallet/chosen.ts';
import { compact, pct, signedPct, usd, usdShort } from './format.ts';
import { readTop, TOP_CHOICES } from './portfolioUrl.ts';
import { Skeleton } from './Skeleton.tsx';
import { Term } from './Term.tsx';
import { toneClass, withArrow } from './tone.ts';
import { UpdatedAgo } from './UpdatedAgo.tsx';
import { openWalletPicker } from './walletPicker.ts';
import { tokenHref } from './tokenUrl.ts';

const SOURCE: Record<string, string> = {
  holder: 'CoinGecko holders',
  trader: 'CoinGecko traders',
  tape: 'trade tape',
  rpc: 'your transactions',
  manual: 'typed in',
};

export function PortfolioView() {
  const [chosen] = useChosenWallet();
  const [top, setTop] = useState(() => readTop(window.location.search));
  const [attempt, setAttempt] = useState(0);
  const state = usePortfolio(chosen?.address ?? null, top, attempt);

  useEffect(() => {
    const before = document.title;
    document.title = 'Portfolio · Fathom';
    return () => {
      document.title = before;
    };
  }, []);

  const ready = state.status === 'reading' || state.status === 'done' ? [...state.rows.values()].flatMap((r) => (r.status === 'ready' ? [r.row] : [])) : [];
  const totals = portfolioTotals(ready);

  return (
    <section className="portfolio">
      <header className="board-head">
        <h1>Portfolio</h1>
        <p>
          {chosen ? (
            <>
              Every token <span className="num">{shortAddress(chosen.address)}</span> holds, and where it stands in each of its biggest.
            </>
          ) : (
            'Every token a wallet holds, and where it stands in each of its biggest.'
          )}{' '}
          Fathom only reads the public address.
        </p>
      </header>

      {!chosen && (
        <div className="empty-card">
          <p>
            Connect a wallet or paste any address to see its portfolio.{' '}
            <button type="button" className="inline" onClick={() => openWalletPicker()}>
              Choose a wallet
            </button>
          </p>
        </div>
      )}

      {state.status === 'listing' && (
        <Skeleton
          label="Reading the wallet's tokens and their prices"
          progress={10}
          shapes={[
            ['cards', 3],
            ['rows', 5],
          ]}
        />
      )}
      {state.status === 'error' && (
        <div className="error" role="alert">
          {state.message}{' '}
          <button type="button" className="inline" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}

      {(state.status === 'reading' || state.status === 'done') && (
        <>
          <div className="grid">
            <div className="card">
              <div className="label">Priced holdings</div>
              <div className="value">{usdShort(state.split.totalUsd)}</div>
              <div className="sub">
                {state.split.top.length + state.split.rest.length} tokens with a price, {state.split.unpriced.length} without
              </div>
            </div>
            <div className="card">
              <div className="label">P/L on the top {state.split.top.length}</div>
              <div className={`value ${toneClass(totals.unrealizedUsd, 0.005)}`}>
                {totals.known
                  ? withArrow(`${totals.unrealizedUsd >= 0 ? '+' : '−'}${usdShort(Math.abs(totals.unrealizedUsd))}`, totals.unrealizedUsd, 0.005)
                  : 'n/a'}
              </div>
              <div className="sub">
                Against what you paid, where it&apos;s known ({totals.known} of {ready.length})
              </div>
            </div>
          </div>

          <div className="board-controls">
            <div className="toggle" role="group" aria-label="Tokens to read in full">
              {TOP_CHOICES.map((n) => (
                <button key={n} type="button" aria-pressed={top === n} onClick={() => setTop(n)}>
                  Top {n}
                </button>
              ))}
            </div>
            <span className="muted">Each token read in full costs about 8 CoinGecko calls, so only the biggest are read.</span>
            {state.status === 'done' && state.readAt !== null && <UpdatedAgo at={state.readAt} onRefresh={() => setAttempt((n) => n + 1)} />}
          </div>

          <div className="table-card board-table-wrap">
            <table className="walls-table board-table">
              <thead>
                <tr>
                  <th scope="col">Token</th>
                  <th scope="col">Value</th>
                  <th scope="col">You paid</th>
                  <th scope="col">P/L</th>
                  <th scope="col">
                    <Term slug="where-you-stand">Bought lower than</Term>
                  </th>
                  <th scope="col">
                    <Term slug="avg-entry">vs avg entry</Term>
                  </th>
                  <th scope="col">
                    <Term slug="breakeven-wall">Next wall</Term>
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.split.top.map((h) => (
                  <PortfolioLine
                    key={h.mint}
                    symbol={h.token?.symbol ?? h.mint.slice(0, 4)}
                    mint={h.mint}
                    valueUsd={h.valueUsd}
                    state={state.rows.get(h.mint)}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {state.split.rest.length > 0 && (
            <details className="exit-excluded">
              <summary>
                {state.split.rest.length} smaller {state.split.rest.length === 1 ? 'holding' : 'holdings'}, valued only
              </summary>
              <ul>
                {state.split.rest.map((h) => (
                  <li key={h.mint}>
                    <a href={tokenHref(h.mint)}>{h.token?.symbol ?? shortAddress(h.mint)}</a>: <span className="num">{compact(h.amount)}</span>, about{' '}
                    <span className="num">{usd(h.valueUsd)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}

function PortfolioLine({ symbol, mint, valueUsd, state }: { symbol: string; mint: string; valueUsd: number | null; state: RowState | undefined }) {
  const href = tokenHref(mint);
  if (!state || state.status !== 'ready')
    return (
      <tr className="board-waiting">
        <td>
          <a className="board-token" href={href}>
            <span className="board-dot" aria-hidden="true" />
            <span className="board-symbol">{symbol}</span>
          </a>
        </td>
        <td>{usd(valueUsd)}</td>
        <td colSpan={5} className="muted">
          {state?.status === 'error' ? state.message : <span className="sk sk-cell" aria-label="Reading" />}
        </td>
      </tr>
    );
  const r: PortfolioRow = state.row;
  return (
    <tr>
      <td>
        <a className="board-token" href={href}>
          {r.image ? <img src={r.image} alt="" width={28} height={28} loading="lazy" /> : <span className="board-dot" aria-hidden="true" />}
          <span>
            <span className="board-symbol">{r.symbol}</span>
            <span className="muted">{compact(r.balance)} tokens</span>
          </span>
        </a>
      </td>
      <td>{usd(r.valueUsd)}</td>
      <td title={r.source ? `From ${SOURCE[r.source] ?? r.source}` : 'No buy price found'}>
        {r.avgBuyUsd === null ? <span className="muted">Unknown</span> : usd(r.avgBuyUsd)}
      </td>
      <td className={toneClass(r.returnPct)}>{r.returnPct === null ? 'n/a' : withArrow(signedPct(r.returnPct), r.returnPct)}</td>
      <td>{pct(r.boughtLowerThanPct)}</td>
      <td className={toneClass(r.gap)}>{withArrow(signedPct(r.gap), r.gap)}</td>
      <td>{r.nextWallUsd === null ? <span className="muted">None</span> : usd(r.nextWallUsd)}</td>
    </tr>
  );
}
