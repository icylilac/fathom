/**
 * Keeps Fathom under CoinGecko's rate limit (500 calls/min on Analyst).
 *
 * Two rules at once: a token bucket that refills `perMinute` tokens a minute,
 * and a cap on requests in flight, so one big analysis can't starve the rest.
 */
export interface LimiterOptions {
  perMinute: number;
  concurrency: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export interface Limiter {
  run<T>(task: () => Promise<T>): Promise<T>;
  /** Calls waiting for a slot, for progress UIs. */
  readonly pending: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createLimiter({ perMinute, concurrency, now = Date.now, sleep = defaultSleep }: LimiterOptions): Limiter {
  const refillPerMs = perMinute / 60_000;
  let tokens = perMinute;
  let last = now();
  let active = 0;
  const queue: Array<() => void> = [];

  function refill() {
    const t = now();
    tokens = Math.min(perMinute, tokens + (t - last) * refillPerMs);
    last = t;
  }

  async function acquire(): Promise<void> {
    if (active >= concurrency) await new Promise<void>((resolve) => queue.push(resolve));
    active++;
    refill();
    while (tokens < 1) {
      await sleep(Math.ceil((1 - tokens) / refillPerMs));
      refill();
    }
    tokens -= 1;
  }

  function release() {
    active--;
    queue.shift()?.();
  }

  return {
    async run<T>(task: () => Promise<T>): Promise<T> {
      await acquire();
      try {
        return await task();
      } finally {
        release();
      }
    },
    get pending() {
      return queue.length;
    },
  };
}

/** Shared limiter for the app: 400/min leaves headroom under the 500/min plan limit. */
export const cgLimiter = createLimiter({ perMinute: 400, concurrency: 8 });
