/**
 * The public page for a snapshot, at /verify/<signature>: what the memo says, what could be
 * checked about it, and what happened to the price after.
 */
import { useEffect, useState } from 'react';
import type { Verification } from '../snapshot/verify.ts';
import { shortAddress } from '../solana/address.ts';
import { pct, shortDate, usd } from './format.ts';
import { MySnapshots } from './MySnapshots.tsx';
import { ShareCard } from './ShareCard.tsx';
import { signedPct } from './format.ts';
import { Skeleton } from './Skeleton.tsx';
import { Change } from './Change.tsx';
import { explorerAddress, explorerTx } from './snapshotView.ts';
import { MISSING_TRIES, useVerify } from './useVerify.ts';
import { checkLight, memoParts, sinceLines, verifyChecks, type Found, type Tone } from './verifyView.ts';
import { tokenHref } from './tokenUrl.ts';

const MARK: Record<Tone, string> = { good: '✓', warn: '!', bad: '✕', info: 'i' };

export function VerifyView({ signature }: { signature: string }) {
  const [attempt, setAttempt] = useState(0);
  const state = useVerify(signature, attempt);

  return (
    <section className="verify">
      {state.status === 'loading' && (
        <Skeleton
          label={state.tries > 1 ? `Waiting for the transaction to show up (try ${state.tries} of ${MISSING_TRIES})` : 'Reading the snapshot from Solana'}
          shapes={[['line'], ['cards', 4], ['rows', 4]]}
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

      {state.status === 'ready' && state.verification.status !== 'found' && (
        <NotFound signature={signature} verification={state.verification} onRetry={() => setAttempt((n) => n + 1)} />
      )}
      {state.status === 'ready' && state.verification.status === 'found' && <Snapshot signature={signature} v={state.verification} />}
    </section>
  );
}

function NotFound({
  signature,
  verification: v,
  onRetry,
}: {
  signature: string;
  verification: Exclude<Verification, { status: 'found' }>;
  onRetry: () => void;
}) {
  const title =
    v.status === 'missing'
      ? 'No transaction with this signature yet'
      : v.status === 'failed'
        ? 'This transaction failed, so nothing was recorded'
        : 'This transaction is not a Fathom snapshot';
  return (
    <div className="verify-empty">
      <h1>{title}</h1>
      <p className="note">
        {v.status === 'missing'
          ? 'A snapshot that was just sent can take a few seconds to appear. If it was sent from a wallet on devnet or testnet, this page only reads mainnet.'
          : v.status === 'not-snapshot'
            ? `${v.reason}.`
            : 'The memo in a failed transaction is never recorded.'}
      </p>
      {v.status === 'not-snapshot' && v.memo && <pre className="memo">{v.memo}</pre>}
      <div className="actions">
        {v.status === 'missing' && (
          <button type="button" className="small" onClick={onRetry}>
            Look again
          </button>
        )}
        <a className="small-link" href={explorerTx(signature)} target="_blank" rel="noreferrer">
          Open in Solana Explorer
        </a>
      </div>
    </div>
  );
}

function Snapshot({ signature, v }: { signature: string; v: Found }) {
  const s = v.snapshot;
  const name = v.token?.name ?? s.symbol;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    // A shared link should read as the snapshot it is, in the tab and in history.
    const before = document.title;
    document.title = `${s.symbol} snapshot, ${shortDate(s.takenAt * 1000)} · Fathom`;
    return () => {
      document.title = before;
    };
  }, [s.symbol, s.takenAt]);
  const copy = () =>
    void navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });

  return (
    <>
      <header className="verify-head">
        <div className="eyebrow">Snapshot on Solana · {shortDate(s.takenAt * 1000)}</div>
        <h1>
          {name} <span className="symbol">{s.symbol}</span>
        </h1>
        <p className="note">
          Fathom&apos;s read of this token&apos;s holders&apos; avg entry as <span className="num">{shortAddress(v.signer)}</span> saw it, written into a Solana
          memo. Below: what could be checked, and what happened after.
        </p>
        <div className="actions">
          <a className="button primary" href={tokenHref(s.mint)}>
            See today&apos;s check →
          </a>
          <button type="button" className="small" onClick={copy}>
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <a className="small-link" href={explorerTx(signature)} target="_blank" rel="noreferrer">
            Solana Explorer
          </a>
          <ShareCard
            text={`$${s.symbol} snapshot on Solana, ${shortDate(s.takenAt * 1000)}: ${pct(s.underwaterPct)} of priced supply underwater, avg entry ${usd(s.waterlineUsd)}. Check it yourself via Fathom`}
            model={{
              eyebrow: `Snapshot on Solana · ${shortDate(s.takenAt * 1000)}`,
              title: name,
              symbol: s.symbol,
              price: usd(s.priceUsd),
              stats: [
                { label: 'Avg entry then', value: usd(s.waterlineUsd), tone: null },
                { label: 'Underwater then', value: pct(s.underwaterPct), tone: (s.underwaterPct ?? 0) >= 50 ? 'down' : 'up' },
                { label: 'Since', value: signedPct(v.since.change), tone: v.since.change === null ? null : v.since.change >= 0 ? 'up' : 'down' },
              ],
              line: `Signed by ${shortAddress(v.signer)} in slot ${v.slot.toLocaleString('en-US')}. The chain can't be backdated.`,
              url: window.location.href,
            }}
          />
        </div>
      </header>

      <div className="receipt" aria-label="Chain record">
        <div className={`stamp${v.timing.kind === 'ahead' || v.price.kind === 'off' ? ' stamp-warn' : ''}`} aria-hidden="true">
          Recorded
          <br />
          on Solana
        </div>
        <dl className="receipt-rows">
          <div>
            <dt>Slot</dt>
            <dd className="num">{v.slot.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>Block time</dt>
            <dd className="num">{v.blockTime ? shortDate(v.blockTime * 1000) : 'Not reported'}</dd>
          </div>
          <div>
            <dt>Signer</dt>
            <dd className="num">
              <a href={explorerAddress(v.signer)} target="_blank" rel="noreferrer">
                {shortAddress(v.signer)}
              </a>
            </dd>
          </div>
          <div>
            <dt>Signature</dt>
            <dd className="num">
              <a href={explorerTx(signature)} target="_blank" rel="noreferrer">
                {shortAddress(signature)}
              </a>
            </dd>
          </div>
        </dl>
        <MemoCode memo={v.memo} />
      </div>

      <h3 className="section-title">Then</h3>
      <div className="grid">
        <div className="card">
          <div className="label">Price</div>
          <div className="value">{usd(s.priceUsd)}</div>
        </div>
        <div className="card">
          <div className="label">Holders&apos; avg entry</div>
          <div className="value">{usd(s.waterlineUsd)}</div>
          <div className="sub">
            {s.priceUsd !== null && s.waterlineUsd !== null && s.waterlineUsd > 0 ? (
              <>
                Price was <Change ratio={s.priceUsd / s.waterlineUsd - 1} /> vs the avg entry
              </>
            ) : (
              ' '
            )}
          </div>
        </div>
        <div className="card">
          <div className="label">Underwater</div>
          <div className="value">{pct(s.underwaterPct)}</div>
          <div className="sub">
            of priced supply; at least <span className="num">{pct(s.underwaterSupplyPct)}</span> of all supply
          </div>
        </div>
        <div className="card">
          <div className="label">Supply with a known buy price</div>
          <div className="value">{pct(s.knownPct)}</div>
          <div className="sub">Confidence: {s.confidence}</div>
        </div>
      </div>

      {s.walls.length > 0 && (
        <div className="table-card">
          <h3>Breakeven walls then</h3>
          <table className="walls-table">
            <thead>
              <tr>
                <th scope="col">Price</th>
                <th scope="col">Underwater supply</th>
                <th scope="col">Reached since</th>
              </tr>
            </thead>
            <tbody>
              {v.since.walls.map((w) => (
                <tr key={w.priceUsd}>
                  <td>{usd(w.priceUsd)}</td>
                  <td>{pct(w.sharePct)}</td>
                  <td className={w.reached ? 'up' : 'muted'}>{v.since.highUsd === null ? 'n/a' : w.reached ? 'Yes' : 'Not yet'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {s.you && (
        <div className="table-card">
          <h3>The signer&apos;s position, as they published it</h3>
          <p className="note">
            <span className="num">{s.you.balance.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span> {s.symbol} at an average of{' '}
            <span className="num">{usd(s.you.avgBuyUsd)}</span>.{' '}
            <a href={tokenHref(s.mint, { wallet: v.signer })}>See where this wallet stands today</a>.
          </p>
        </div>
      )}

      <h3 className="section-title">Since then</h3>
      <ul className="since">
        {sinceLines(v).map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>

      <h3 className="section-title">Checks</h3>
      <ul className="checks">
        {verifyChecks(v).map((c) => (
          <li key={c.title} className={`check-${c.tone}`}>
            <span className={`light light-${checkLight(c.tone)}`} aria-hidden="true" />
            <span className="mark" aria-hidden="true">
              {MARK[c.tone]}
            </span>
            <div>
              <strong>{c.title}</strong>
              <span>{c.body}</span>
            </div>
          </li>
        ))}
      </ul>

      <MySnapshots mint={s.mint} signer={v.signer} current={signature} />

      <div className="table-card">
        <h3>The memo</h3>
        <MemoCode memo={v.memo} />
        <p className="note">
          Signed by{' '}
          <a href={explorerAddress(v.signer)} target="_blank" rel="noreferrer">
            {v.signer}
          </a>
          . The format is described in Fathom&apos;s docs: one line of key=value fields, readable on any explorer.
        </p>
      </div>
    </>
  );
}

/** The memo set like code: the version tag, each key and each value in its own colour. */
function MemoCode({ memo }: { memo: string }) {
  return (
    <pre className="memo memo-code">
      <code>
        {memoParts(memo).map((p, i) => (
          <span key={i} className={`memo-${p.kind}`}>
            {p.text}
          </span>
        ))}
      </code>
    </pre>
  );
}
