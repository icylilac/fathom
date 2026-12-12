import { describe, expect, it } from 'vitest';
import { createKeymap, GO_WINDOW_MS, SHORTCUTS, type KeyPress } from './shortcuts.ts';

const k = (key: string, at = 0, o: Partial<KeyPress> = {}): KeyPress => ({ key, at, inField: false, modified: false, ...o });

describe('keyboard shortcuts', () => {
  it('goes somewhere with g and a letter', () => {
    const press = createKeymap();
    expect(press(k('g', 0))).toBeNull();
    expect(press(k('b', 300))).toEqual({ kind: 'go', path: '/board' });
    expect(press(k('g', 1000))).toBeNull();
    expect(press(k('W', 1200))).toEqual({ kind: 'go', path: '/watchlist' });
  });

  it('forgets the g after a moment, or after any other key', () => {
    const press = createKeymap();
    press(k('g', 0));
    expect(press(k('b', GO_WINDOW_MS + 1))).toBeNull();
    press(k('g', 5000));
    expect(press(k('x', 5100))).toBeNull();
    expect(press(k('b', 5200))).toBeNull();
  });

  it('opens search and help', () => {
    const press = createKeymap();
    expect(press(k('/'))).toEqual({ kind: 'search' });
    expect(press(k('?'))).toEqual({ kind: 'help' });
  });

  it('leaves typing and the browser’s own shortcuts alone, but Escape always closes', () => {
    const press = createKeymap();
    expect(press(k('/', 0, { inField: true }))).toBeNull();
    expect(press(k('g', 0, { modified: true }))).toBeNull();
    expect(press(k('Escape', 0, { inField: true }))).toEqual({ kind: 'close' });
  });

  it('lists every shortcut once for the help sheet', () => {
    const keys = SHORTCUTS.map((s) => s.keys);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('g e');
  });

  it('opens the palette on Ctrl K or ⌘ K, even while typing', () => {
    const press = createKeymap();
    expect(press(k('k', 0, { modified: true, command: true }))).toEqual({ kind: 'palette' });
    expect(press(k('K', 0, { modified: true, command: true, inField: true }))).toEqual({ kind: 'palette' });
    // Alt K is the browser's, and a plain k is a letter.
    expect(press(k('k', 0, { modified: true }))).toBeNull();
    expect(press(k('k'))).toBeNull();
  });
});
