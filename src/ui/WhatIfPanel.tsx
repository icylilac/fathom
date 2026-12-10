/**
 * The what-if readout under the chart: pick a price (drag the rail, step it with the keys, or jump
 * to a level) and see what the holders, the walls and your position would look like there.
 */
import { useMemo, useState } from 'react';
import type { Analysis } from '../analysis/load.ts';
import { usd } from './format.ts';
import { Term } from './Term.tsx';
import { toneClass, withArrow } from './tone.ts';
import { whatIf, whatIfJumps, whatIfLines } from './whatIf.ts';

export interface WhatIfPanelProps {
  analysis: Pick<Analysis, 'token' | 'positions' | 'walls' | 'waterline'>;
  whatIfUsd: number | null;
  onWhatIf: (priceUsd: number | null) => void;
  /** Your balance and average, when a wallet with a position is chosen. */
  you: { balance: number; basisUsd: number } | null;
}

export function WhatIfPanel({ analysis: a, whatIfUsd, onWhatIf, you }: WhatIfPanelProps) {
  const now = a.token.priceUsd;
  const [copied, setCopied] = useState(false);
  const copy = () =>
    void navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  const jumps = whatIfJumps(now, a.waterline.priceUsd, a.walls, you?.basisUsd ?? null);
  const result = useMemo(
    () =>
      whatIfUsd !== null && now !== null && now > 0
        ? whatIf({ positions: a.positions, walls: a.walls, nowUsd: now, avgEntryUsd: a.waterline.priceUsd, you }, whatIfUsd)
        : null,
    [a, now, whatIfUsd, you],
  );

  return (
    <section className="what-if-panel" aria-labelledby="what-if-title" aria-live="polite">
      <div className="what-if-head">
        <h3 id="what-if-title">
          <Term slug="what-if">What if</Term> {a.token.symbol} went to…
        </h3>
        <div className="jumps" role="group" aria-label="Jump to a level">
          {jumps.map((j) => (
            <button key={j.key} type="button" className="size" aria-pressed={whatIfUsd === j.priceUsd} onClick={() => onWhatIf(j.priceUsd)}>
              {j.label} · <span className="num">{usd(j.priceUsd)}</span>
            </button>
          ))}
          {whatIfUsd !== null && (
            <>
              <button type="button" className="inline" onClick={copy} title="The link keeps this price">
                {copied ? 'Copied' : 'Copy link'}
              </button>
              <button type="button" className="inline" onClick={() => onWhatIf(null)}>
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {!result && (
        <p className="note">Drag the rail on the right of the chart to any price, or jump to a level above, to see who would be back to even there.</p>
      )}

      {result && (
        <>
          <ul className="what-if-lines">
            {whatIfLines(result, a.token.symbol).map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          {result.you && (
            <p className="what-if-you">
              Your position would be worth <span className="num">{usd(result.you.valueUsd)}</span>,{' '}
              <span className={toneClass(result.you.unrealizedUsd, 0.005)}>
                {withArrow(`${result.you.unrealizedUsd >= 0 ? '+' : '−'}${usd(Math.abs(result.you.unrealizedUsd))}`, result.you.unrealizedUsd, 0.005)}
              </span>{' '}
              against your average.
            </p>
          )}
        </>
      )}
    </section>
  );
}
