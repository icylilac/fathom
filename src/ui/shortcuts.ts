/**
 * Keyboard shortcuts, GitHub style: "/" to paste a token, "g" then a letter to go somewhere,
 * "?" for the list. Pure, so the timing of two-key shortcuts is tested without a browser.
 */
import { BOARD_PATH } from './boardUrl.ts';
import { EXTENSION_PATH } from './extensionUrl.ts';
import { GLOSSARY_PATH } from './glossary.ts';
import { PORTFOLIO_PATH } from './portfolioUrl.ts';
import { WATCHLIST_PATH } from './watchUrl.ts';

export type ShortcutAction = { kind: 'go'; path: string } | { kind: 'search' } | { kind: 'help' } | { kind: 'close' };

/** "g" then one of these, within GO_WINDOW_MS. */
export const GO_TO: readonly { key: string; path: string; label: string }[] = [
  { key: 'h', path: '/', label: 'Check a token' },
  { key: 'b', path: BOARD_PATH, label: 'Underwater Board' },
  { key: 'w', path: WATCHLIST_PATH, label: 'Watchlist' },
  { key: 'p', path: PORTFOLIO_PATH, label: 'Portfolio' },
  { key: 'v', path: '/verify', label: 'Verify a snapshot' },
  { key: 'l', path: GLOSSARY_PATH, label: 'Glossary' },
  { key: 'e', path: EXTENSION_PATH, label: 'Browser extension' },
];

export const GO_WINDOW_MS = 1500;

/** Every shortcut, for the help sheet. */
export const SHORTCUTS: readonly { keys: string; does: string }[] = [
  { keys: '/', does: 'Paste a token address' },
  ...GO_TO.map((g) => ({ keys: `g ${g.key}`, does: g.label })),
  { keys: '?', does: 'Show these shortcuts' },
  { keys: 'Esc', does: 'Close this sheet' },
];

export interface KeyPress {
  key: string;
  /** Typing in a field, where letters are letters. */
  inField: boolean;
  /** Ctrl, Alt or Meta held: the browser's shortcut, not ours. */
  modified: boolean;
  at: number;
}

/** Keeps the "g" waiting for its second key; returns what a key press should do. */
export function createKeymap() {
  let pendingGoAt: number | null = null;
  return function press(k: KeyPress): ShortcutAction | null {
    if (k.key === 'Escape') {
      pendingGoAt = null;
      return { kind: 'close' };
    }
    if (k.inField || k.modified) return null;
    if (pendingGoAt !== null && k.at - pendingGoAt <= GO_WINDOW_MS) {
      pendingGoAt = null;
      const target = GO_TO.find((g) => g.key === k.key.toLowerCase());
      return target ? { kind: 'go', path: target.path } : null;
    }
    pendingGoAt = null;
    if (k.key === 'g') {
      pendingGoAt = k.at;
      return null;
    }
    if (k.key === '/') return { kind: 'search' };
    if (k.key === '?') return { kind: 'help' };
    return null;
  };
}
