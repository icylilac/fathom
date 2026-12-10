/** The page's one watchlist, shared by every component and kept in step with other tabs. */
import { useSyncExternalStore } from 'react';
import { createWatchStore, WATCH_KEY, type WatchStore, type Watched } from './store.ts';

let store: WatchStore | null = null;

export function watchStore(): WatchStore {
  if (!store) {
    store = createWatchStore(typeof localStorage === 'undefined' ? null : localStorage);
    // Another tab starred or removed a token: read the list again.
    if (typeof window !== 'undefined') window.addEventListener('storage', (e) => e.key === WATCH_KEY && store?.reload());
  }
  return store;
}

export function useWatchlist(): readonly Watched[] {
  const s = watchStore();
  return useSyncExternalStore(s.subscribe, s.list, s.list);
}

export function useWatched(mint: string): boolean {
  const s = watchStore();
  return useSyncExternalStore(
    s.subscribe,
    () => s.has(mint),
    () => s.has(mint),
  );
}
