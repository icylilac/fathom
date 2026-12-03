import { describe, expect, it } from 'vitest';
import { HttpError, parseRetryAfter, withRetry } from './retry.ts';

const noSleep = { sleep: async () => {}, random: () => 1 };

describe('withRetry', () => {
  it('retries a 429 and then succeeds', async () => {
    let calls = 0;
    const result = await withRetry(async () => {
      calls++;
      if (calls < 3) throw new HttpError(429, 'slow down');
      return 'ok';
    }, noSleep);
    expect(result).toBe('ok');
    expect(calls).toBe(3);
  });

  it('does not retry a 404', async () => {
    let calls = 0;
    await expect(
      withRetry(async () => {
        calls++;
        throw new HttpError(404, 'missing');
      }, noSleep),
    ).rejects.toThrow('missing');
    expect(calls).toBe(1);
  });

  it('gives up after the last attempt', async () => {
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls++;
          throw new HttpError(503, 'down');
        },
        { ...noSleep, attempts: 3 },
      ),
    ).rejects.toThrow('down');
    expect(calls).toBe(3);
  });

  it('waits as long as Retry-After says', async () => {
    const waits: number[] = [];
    let calls = 0;
    await withRetry(
      async () => {
        if (calls++ === 0) throw new HttpError(429, 'slow down', 2000);
        return 'ok';
      },
      { sleep: async (ms) => void waits.push(ms) },
    );
    expect(waits).toEqual([2000]);
  });
});

describe('parseRetryAfter', () => {
  it('reads seconds and HTTP dates', () => {
    expect(parseRetryAfter('3')).toBe(3000);
    expect(parseRetryAfter('Thu, 03 Dec 2026 10:00:10 GMT', Date.parse('Thu, 03 Dec 2026 10:00:00 GMT'))).toBe(10_000);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter('soon')).toBeUndefined();
  });
});
