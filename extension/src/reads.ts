/**
 * The worker's memory of recent reads. A quick read costs 8 CoinGecko calls, and people flick
 * between tabs on the same token, so a read is reused for a few minutes and two tabs asking at
 * once share one request.
 */
export const READ_TTL_MS = 5 * 60_000;

export class Reads<T> {
  private done = new Map<string, { value: T; at: number }>();
  private pending = new Map<string, Promise<T>>();

  private readonly now: () => number;
  private readonly ttlMs: number;
  private readonly max: number;

  constructor(now: () => number = Date.now, ttlMs = READ_TTL_MS, max = 50) {
    this.now = now;
    this.ttlMs = ttlMs;
    this.max = max;
  }

  /** A fresh read for `key`, or null. */
  peek(key: string): T | null {
    const hit = this.done.get(key);
    if (!hit) return null;
    if (this.now() - hit.at >= this.ttlMs) {
      this.done.delete(key);
      return null;
    }
    return hit.value;
  }

  /** The cached read, the one already on its way, or a new one from `load`. Failures aren't kept. */
  get(key: string, load: () => Promise<T>): Promise<T> {
    const hit = this.peek(key);
    if (hit !== null) return Promise.resolve(hit);
    const inFlight = this.pending.get(key);
    if (inFlight) return inFlight;
    const p = load()
      .then((value) => {
        this.done.set(key, { value, at: this.now() });
        // Oldest first: Maps keep insertion order.
        while (this.done.size > this.max) this.done.delete(this.done.keys().next().value!);
        return value;
      })
      .finally(() => this.pending.delete(key));
    this.pending.set(key, p);
    return p;
  }
}
