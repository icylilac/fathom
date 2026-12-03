import { beforeEach, describe, expect, it } from 'vitest';
import { cached, clearCache, readCache, writeCache } from './cache.ts';

beforeEach(() => clearCache());

describe('cached', () => {
  it('shares one in-flight request between callers', async () => {
    let loads = 0;
    const load = async () => {
      loads++;
      await new Promise((r) => setTimeout(r, 5));
      return { holders: 40 };
    };
    const [a, b] = await Promise.all([cached('k', 1000, load), cached('k', 1000, load)]);
    expect(loads).toBe(1);
    expect(a).toBe(b);
  });

  it('serves from cache until the TTL passes', async () => {
    let loads = 0;
    await cached('k', 60_000, async () => ++loads);
    await cached('k', 60_000, async () => ++loads);
    expect(loads).toBe(1);
  });

  it('does not cache failures', async () => {
    await expect(cached('k', 1000, () => Promise.reject(new Error('429')))).rejects.toThrow('429');
    await expect(cached('k', 1000, async () => 'ok')).resolves.toBe('ok');
  });
});

describe('readCache', () => {
  it('expires entries', () => {
    writeCache('k', 'v', 1000, 0);
    expect(readCache('k', 500)).toBe('v');
    expect(readCache('k', 1500)).toBeUndefined();
  });
});
