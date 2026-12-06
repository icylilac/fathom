import { describe, expect, it } from 'vitest';
import { HttpError } from '../lib/retry.ts';
import { poolsError } from './usePools.ts';

describe('poolsError', () => {
  it('reuses the analysis wording, but about pools', () => {
    expect(poolsError(new HttpError(429, 'x'))).toMatch(/Rate-limited/);
    expect(poolsError(new Error('network'))).toBe('Could not load the pools for this token. Try again.');
  });
});
