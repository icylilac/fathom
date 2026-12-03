/** Retry for CoinGecko calls: back off on 429 and 5xx, honour Retry-After, give up on other 4xx. */

export class HttpError extends Error {
  readonly status: number;
  readonly retryAfterMs: number | undefined;

  constructor(status: number, message: string, retryAfterMs?: number) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

export function isRetryable(err: unknown): boolean {
  if (err instanceof HttpError) return err.status === 429 || err.status >= 500;
  // Network failures (fetch rejects with TypeError) are worth another try.
  return err instanceof TypeError;
}

/** Retry-After is either seconds or an HTTP date. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - now);
}

export interface RetryOptions {
  attempts?: number;
  baseMs?: number;
  maxMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function withRetry<T>(task: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const { attempts = 4, baseMs = 500, maxMs = 15_000, sleep = defaultSleep, random = Math.random } = opts;
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (err) {
      if (attempt >= attempts || !isRetryable(err)) throw err;
      const hinted = err instanceof HttpError ? err.retryAfterMs : undefined;
      // Exponential backoff with full jitter, unless the server told us how long to wait.
      const wait = hinted ?? Math.min(maxMs, baseMs * 2 ** (attempt - 1)) * (0.5 + random() / 2);
      await sleep(Math.min(maxMs, wait));
    }
  }
}
