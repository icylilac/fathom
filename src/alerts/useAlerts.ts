/** The page's one alert store, shared by every component and kept in step with other tabs. */
import { useSyncExternalStore } from 'react';
import type { AlertRule } from './rules.ts';
import { ALERTS_KEY, createAlertStore, type AlertStore } from './store.ts';

let store: AlertStore | null = null;

export function alertStore(): AlertStore {
  if (!store) {
    store = createAlertStore(typeof localStorage === 'undefined' ? null : localStorage);
    if (typeof window !== 'undefined') window.addEventListener('storage', (e) => e.key === ALERTS_KEY && store?.reload());
  }
  return store;
}

export function useAlertRules(): readonly AlertRule[] {
  const s = alertStore();
  return useSyncExternalStore(s.subscribe, s.list, s.list);
}
