/**
 * Alerts for one token, on its view: one-click rules for the next wall, the avg entry and your
 * breakeven, a custom price, and the rules already set. Checked while any Fathom tab is open.
 */
import { useState, type FormEvent } from 'react';
import { askForNotifications, notificationPermission, type Permission } from '../alerts/notify.ts';
import { alertOptions, describeRule, KIND_LABEL } from '../alerts/rules.ts';
import { alertStore, useAlertRules } from '../alerts/useAlerts.ts';
import { ago, usd } from './format.ts';
import { parsePrice } from './standView.ts';

export interface AlertsPanelProps {
  mint: string;
  symbol: string;
  priceUsd: number | null;
  avgEntryUsd: number | null;
  nextWallUsd: number | null;
  youBasisUsd: number | null;
}

export function AlertsPanel({ mint, symbol, priceUsd, avgEntryUsd, nextWallUsd, youBasisUsd }: AlertsPanelProps) {
  const rules = useAlertRules().filter((r) => r.mint === mint);
  const [permission, setPermission] = useState<Permission>(notificationPermission);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const options = alertOptions(priceUsd, avgEntryUsd, nextWallUsd, youBasisUsd);
  const waiting = (level: number) => rules.some((r) => r.firedAt === null && Math.abs(r.levelUsd / level - 1) < 1e-6);

  function addRule(kind: 'wall' | 'avg-entry' | 'breakeven' | 'price', levelUsd: number) {
    if (priceUsd === null) return;
    alertStore().add({ mint, symbol, kind, levelUsd, nowUsd: priceUsd });
    // Ask once, at the moment it's useful; a refusal still leaves the in-page toasts.
    if (permission === 'default') void askForNotifications().then(setPermission);
  }

  function onCustom(e: FormEvent) {
    e.preventDefault();
    const p = parsePrice(draft);
    if (p === null) {
      setError('Enter a price above zero, like 0.12.');
      return;
    }
    setError(null);
    setDraft('');
    addRule('price', p);
  }

  return (
    <section className="alerts-panel" id="alerts" aria-labelledby="alerts-title">
      <div className="what-if-head">
        <h3 id="alerts-title">Alerts</h3>
        {permission === 'denied' && <span className="muted">Notifications are blocked for this site, so alerts show in the page only.</span>}
        {permission === 'unsupported' && <span className="muted">This browser has no notifications, so alerts show in the page only.</span>}
      </div>
      <div className="jumps" role="group" aria-label="Add an alert">
        {options.map((o) => (
          <button key={o.kind} type="button" className="size" disabled={waiting(o.levelUsd)} onClick={() => addRule(o.kind, o.levelUsd)}>
            {KIND_LABEL[o.kind]} · <span className="num">{usd(o.levelUsd)}</span>
          </button>
        ))}
        <form className="alert-custom" onSubmit={onCustom}>
          <label htmlFor="alert-price" className="sr-only">
            Custom alert price in USD
          </label>
          <input id="alert-price" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Custom price" inputMode="decimal" autoComplete="off" />
          <button type="submit" className="size">
            Add
          </button>
        </form>
      </div>
      {error && <p className="wallet-error">{error}</p>}

      {rules.length > 0 ? (
        <ul className="alert-list">
          {rules.map((r) => (
            <li key={r.id} className={r.firedAt !== null ? 'fired' : undefined}>
              <span className="alert-light" aria-hidden="true" />
              <span>
                {describeRule(r, usd)}
                <span className="muted">
                  {' '}
                  · {r.firedAt !== null ? `fired ${ago(r.firedAt)} at ${usd(r.firedPriceUsd)}` : `set ${ago(r.createdAt)}, waiting`}
                </span>
              </span>
              <button type="button" className="inline" onClick={() => alertStore().remove(r.id)} aria-label={`Remove: ${describeRule(r, usd)}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="note">Pick a level and Fathom tells you when {symbol} gets there. Prices are checked every minute while a Fathom tab is open.</p>
      )}
    </section>
  );
}
