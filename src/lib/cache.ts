/**
 * Request cache: keeps results for a TTL and shares in-flight promises, so the
 * board and the token view asking for the same token make one network call.
 * Memory first, then sessionStorage so a reload in the same tab doesn't refetch.
 */
interface Entry {
  value: unknown;
  expires: number;
}

const PREFIX = 'fathom.cg:';
const memory = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

function session(): Storage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

export function readCache<T>(key: string, now = Date.now()): T | undefined {
  const hit = memory.get(key);
  if (hit && hit.expires > now) return hit.value as T;

  const raw = session()?.getItem(PREFIX + key);
  if (!raw) return undefined;
  try {
    const stored = JSON.parse(raw) as Entry;
    if (stored.expires > now) {
      memory.set(key, stored);
      return stored.value as T;
    }
  } catch {
    // Corrupt entry: fall through and drop it.
  }
  session()?.removeItem(PREFIX + key);
  return undefined;
}

export function writeCache(key: string, value: unknown, ttlMs: number, now = Date.now()) {
  const entry = { value, expires: now + ttlMs };
  memory.set(key, entry);
  try {
    session()?.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // Quota full or storage disabled: the in-memory copy is enough.
  }
}

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = readCache<T>(key);
  if (hit !== undefined) return hit;
  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const p = load()
    .then((value) => {
      writeCache(key, value, ttlMs);
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export function clearCache() {
  memory.clear();
  inflight.clear();
  const s = session();
  if (!s) return;
  for (let i = s.length - 1; i >= 0; i--) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX)) s.removeItem(k);
  }
}
