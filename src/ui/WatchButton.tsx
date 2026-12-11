/** ★ Watch: adds a token to the watchlist, or takes it off. Shown on the token view and the board. */
import type { WatchInput } from '../watch/store.ts';
import { useWatched, watchStore } from '../watch/useWatchlist.ts';

export function WatchButton({ token, compact = false }: { token: WatchInput; compact?: boolean }) {
  const on = useWatched(token.mint);
  const label = on ? `Remove ${token.symbol} from the watchlist` : `Add ${token.symbol} to the watchlist`;
  return (
    <button
      type="button"
      className={`watch${on ? ' on' : ''}${compact ? ' compact' : ''}`}
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={(e) => {
        // On the board the button sits inside a row link.
        e.preventDefault();
        e.stopPropagation();
        watchStore().toggle(token);
      }}
    >
      <span aria-hidden="true">{on ? '★' : '☆'}</span>
      {!compact && (on ? ' Watching' : ' Watch')}
    </button>
  );
}
