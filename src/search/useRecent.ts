/** The page's one list of recent tokens, shared by every component and kept in step with other tabs. */
import { useSyncExternalStore } from 'react';
import { createRecentStore, RECENT_KEY, type Recent, type RecentStore } from './recent.ts';

let store: RecentStore | null = null;

export function recentStore(): RecentStore {
  if (!store) {
    store = createRecentStore(typeof localStorage === 'undefined' ? null : localStorage);
    if (typeof window !== 'undefined') window.addEventListener('storage', (e) => e.key === RECENT_KEY && store?.reload());
  }
  return store;
}

export function useRecent(): readonly Recent[] {
  const s = recentStore();
  return useSyncExternalStore(s.subscribe, s.list, s.list);
}
