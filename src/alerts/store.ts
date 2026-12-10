/**
 * Alert rules in localStorage, and the check that fires them. The tab checks while it is open;
 * the browser extension takes over background checks.
 */
import { isAddress } from '../solana/address.ts';
import { crossed, directionTo, type AlertKind, type AlertRule } from './rules.ts';

export const ALERTS_KEY = 'fathom.alerts';
export const MAX_RULES = 50;
const KINDS: readonly AlertKind[] = ['wall', 'avg-entry', 'breakeven', 'price'];

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const finite = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function parseRules(raw: string | null): AlertRule[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.flatMap((row): AlertRule[] => {
    const r = (row ?? {}) as Record<string, unknown>;
    const level = finite(r.levelUsd);
    if (typeof r.id !== 'string' || typeof r.mint !== 'string' || !isAddress(r.mint) || !KINDS.includes(r.kind as AlertKind) || level === null || level <= 0)
      return [];
    return [
      {
        id: r.id,
        mint: r.mint,
        symbol: typeof r.symbol === 'string' ? r.symbol : '',
        kind: r.kind as AlertKind,
        levelUsd: level,
        direction: r.direction === 'down' ? 'down' : 'up',
        createdAt: finite(r.createdAt) ?? 0,
        firedAt: finite(r.firedAt),
        firedPriceUsd: finite(r.firedPriceUsd),
      },
    ];
  });
}

export interface NewRule {
  mint: string;
  symbol: string;
  kind: AlertKind;
  levelUsd: number;
  /** Today's price: the rule points from here to its level. */
  nowUsd: number;
}

export function makeRule(n: NewRule, now = Date.now(), id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`): AlertRule {
  return {
    id,
    mint: n.mint,
    symbol: n.symbol,
    kind: n.kind,
    levelUsd: n.levelUsd,
    direction: directionTo(n.levelUsd, n.nowUsd),
    createdAt: now,
    firedAt: null,
    firedPriceUsd: null,
  };
}

/** Fires every waiting rule whose token has reached its level. Returns the fired rules and the updated list. */
export function checkRules(
  rules: readonly AlertRule[],
  prices: ReadonlyMap<string, number | null>,
  now = Date.now(),
): { fired: AlertRule[]; rules: AlertRule[] } {
  const fired: AlertRule[] = [];
  const next = rules.map((r) => {
    const p = prices.get(r.mint);
    if (r.firedAt !== null || p === null || p === undefined || !crossed(r, p)) return r;
    const f = { ...r, firedAt: now, firedPriceUsd: p };
    fired.push(f);
    return f;
  });
  return { fired, rules: next };
}

export interface AlertStore {
  list: () => readonly AlertRule[];
  add: (n: NewRule, now?: number) => AlertRule | null;
  remove: (id: string) => void;
  /** Checks waiting rules against fresh prices; returns what fired. */
  check: (prices: ReadonlyMap<string, number | null>, now?: number) => AlertRule[];
  clearFired: () => void;
  subscribe: (listener: () => void) => () => void;
  reload: () => void;
}

export function createAlertStore(storage: Storage | null): AlertStore {
  const read = () => {
    try {
      return parseRules(storage?.getItem(ALERTS_KEY) ?? null);
    } catch {
      return [];
    }
  };
  let rules: readonly AlertRule[] = read();
  const listeners = new Set<() => void>();
  const commit = (next: readonly AlertRule[]) => {
    rules = next;
    try {
      storage?.setItem(ALERTS_KEY, JSON.stringify(next));
    } catch {
      // Storage refused: rules still work until the tab closes.
    }
    listeners.forEach((l) => l());
  };
  return {
    list: () => rules,
    add(n, now) {
      if (!isAddress(n.mint) || !(n.levelUsd > 0) || !(n.nowUsd > 0)) return null;
      // The same level for the same token is one rule.
      if (rules.some((r) => r.mint === n.mint && r.firedAt === null && Math.abs(r.levelUsd / n.levelUsd - 1) < 1e-6)) return null;
      const rule = makeRule(n, now);
      commit([...rules, rule].slice(-MAX_RULES));
      return rule;
    },
    remove(id) {
      commit(rules.filter((r) => r.id !== id));
    },
    check(prices, now) {
      const { fired, rules: next } = checkRules(rules, prices, now);
      if (fired.length) commit(next);
      return fired;
    },
    clearFired() {
      commit(rules.filter((r) => r.firedAt === null));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reload() {
      rules = read();
      listeners.forEach((l) => l());
    },
  };
}
