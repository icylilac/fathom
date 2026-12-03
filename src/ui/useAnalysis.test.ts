import { describe, expect, it } from 'vitest';
import { HttpError } from '../lib/retry.ts';
import { errorMessage } from './useAnalysis.ts';

describe('errorMessage', () => {
  it('explains the failures a user can act on', () => {
    expect(errorMessage(new HttpError(404, 'x'))).toMatch(/no onchain data/);
    expect(errorMessage(new HttpError(429, 'x'))).toMatch(/Rate-limited/);
    expect(errorMessage(new HttpError(503, 'x'))).toMatch(/trouble/);
    expect(errorMessage(new Error('network'))).toMatch(/Could not analyse/);
  });
});
