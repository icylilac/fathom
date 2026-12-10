/**
 * Checks alert rules while the tab is open: prices every minute for the tokens with waiting rules,
 * then a notification and a toast for each rule that fired. Mounted once, in the top bar, so it
 * runs on every page. Also draws the toast stack.
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { notify, toastStore, tokenLink } from '../alerts/notify.ts';
import { describeRule } from '../alerts/rules.ts';
import { alertStore, useAlertRules } from '../alerts/useAlerts.ts';
import { useTokenPrices } from '../watch/useTokenPrices.ts';
import { usd } from './format.ts';

export function AlertWatcher() {
  const rules = useAlertRules();
  const mints = useMemo(() => [...new Set(rules.filter((r) => r.firedAt === null).map((r) => r.mint))], [rules]);
  const prices = useTokenPrices(mints);

  useEffect(() => {
    if (prices.at === null) return;
    const map = new Map([...prices.tokens].map(([m, t]) => [m, t.priceUsd]));
    for (const rule of alertStore().check(map)) {
      const title = `Fathom alert: ${rule.symbol}`;
      const body = `${describeRule(rule, usd)}. Now ${usd(rule.firedPriceUsd)}.`;
      notify(rule, title, body);
      toastStore.push({ id: rule.id, title, body, href: tokenLink(rule.mint) });
    }
  }, [prices]);

  return <Toasts />;
}

function Toasts() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.list, toastStore.list);
  if (!toasts.length) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <a href={t.href}>
            <strong>{t.title}</strong>
            <span>{t.body}</span>
          </a>
          <button type="button" aria-label="Dismiss" onClick={() => toastStore.dismiss(t.id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
