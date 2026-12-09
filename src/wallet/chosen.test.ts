import { describe, expect, it, vi } from 'vitest';
import { createWalletStore, initialWallet, SESSION_KEY } from './chosen.ts';

const A = 'GThUX1Atko4tqhN2NaiTazWSeFWMuiUvfFnyJyUghFMJ';
const B = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';

function memory() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe('initialWallet', () => {
  it('prefers the linked address, read-only', () => {
    const s = memory();
    s.setItem(SESSION_KEY, B);
    expect(initialWallet(A, s)).toEqual({ address: A, via: null });
  });

  it('falls back to the one saved in this tab', () => {
    const s = memory();
    s.setItem(SESSION_KEY, B);
    expect(initialWallet(null, s)).toEqual({ address: B, via: null });
  });

  it('ignores a saved value that is not an address, and storage that throws', () => {
    const s = memory();
    s.setItem(SESSION_KEY, 'nope');
    expect(initialWallet(null, s)).toBeNull();
    expect(
      initialWallet(null, {
        getItem: () => {
          throw new Error('denied');
        },
      }),
    ).toBeNull();
  });
});

describe('createWalletStore', () => {
  it('notifies listeners and saves the address for the tab', () => {
    const s = memory();
    const store = createWalletStore(null, s);
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    store.set({ address: A, via: null });
    expect(store.get()?.address).toBe(A);
    expect(s.getItem(SESSION_KEY)).toBe(A);
    store.set(null);
    expect(s.getItem(SESSION_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    store.set({ address: B, via: null });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('refuses an invalid address', () => {
    const store = createWalletStore(null, null);
    store.set({ address: 'not-an-address', via: null });
    expect(store.get()).toBeNull();
  });
});
