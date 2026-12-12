import { describe, expect, it } from 'vitest';
import { searchError } from './useSearch.ts';

describe('searchError', () => {
  it('says to slow down on a rate limit, and offers the address otherwise', () => {
    expect(searchError({ status: 429 })).toMatch(/too fast/);
    expect(searchError(new Error('boom'))).toMatch(/Paste the token address/);
  });
});
