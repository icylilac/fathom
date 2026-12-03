import { describe, expect, it } from 'vitest';
import { createLimiter } from './limiter.ts';

describe('createLimiter', () => {
  it('never runs more than `concurrency` tasks at once', async () => {
    const limiter = createLimiter({ perMinute: 1000, concurrency: 2 });
    let running = 0;
    let peak = 0;
    const task = async () => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
    };
    await Promise.all(Array.from({ length: 8 }, () => limiter.run(task)));
    expect(peak).toBe(2);
  });

  it('waits for the bucket to refill once it is empty', async () => {
    let clock = 0;
    const waits: number[] = [];
    const limiter = createLimiter({
      perMinute: 60, // one token a second
      concurrency: 100,
      now: () => clock,
      sleep: async (ms) => {
        waits.push(ms);
        clock += ms;
      },
    });
    for (let i = 0; i < 62; i++) await limiter.run(async () => i);
    // 60 tokens up front, then each extra call waits about one second.
    expect(waits).toHaveLength(2);
    expect(waits.every((ms) => ms >= 999 && ms <= 1000)).toBe(true);
  });

  it('frees the slot when a task throws', async () => {
    const limiter = createLimiter({ perMinute: 1000, concurrency: 1 });
    await expect(limiter.run(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(limiter.run(async () => 'ok')).resolves.toBe('ok');
  });
});
