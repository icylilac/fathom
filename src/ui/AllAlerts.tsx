/** Every alert rule across tokens, on the watchlist page: what's waiting, what fired, and a way to clear the fired ones. */
import { describeRule } from '../alerts/rules.ts';
import { alertStore, useAlertRules } from '../alerts/useAlerts.ts';
import { ago, usd } from './format.ts';
import { tokenHref } from './tokenUrl.ts';

export function AllAlerts() {
  const rules = useAlertRules();
  if (!rules.length) return null;
  const fired = rules.filter((r) => r.firedAt !== null).length;
  return (
    <section className="alerts-panel" aria-labelledby="all-alerts-title">
      <div className="what-if-head">
        <h3 id="all-alerts-title">Alerts</h3>
        {fired > 0 && (
          <button type="button" className="inline" onClick={() => alertStore().clearFired()}>
            Clear {fired} fired
          </button>
        )}
      </div>
      <ul className="alert-list">
        {rules.map((r) => (
          <li key={r.id} className={r.firedAt !== null ? 'fired' : undefined}>
            <span className="alert-light" aria-hidden="true" />
            <span>
              <a href={tokenHref(r.mint, {}, 'alerts')}>{describeRule(r, usd)}</a>
              <span className="muted"> · {r.firedAt !== null ? `fired ${ago(r.firedAt)} at ${usd(r.firedPriceUsd)}` : 'waiting'}</span>
            </span>
            <button type="button" className="inline" onClick={() => alertStore().remove(r.id)} aria-label={`Remove: ${describeRule(r, usd)}`}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <p className="note">Checked every minute while a Fathom tab is open. The browser extension will check in the background.</p>
    </section>
  );
}
