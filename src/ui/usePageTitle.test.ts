import { describe, expect, it } from 'vitest';
import { pageTitle } from './usePageTitle.ts';

describe('pageTitle', () => {
  it('ends every title with the name, and falls back to the tagline', () => {
    expect(pageTitle('Watchlist')).toBe('Watchlist · Fathom');
    expect(pageTitle('')).toBe('Fathom · know where you stand');
  });
});
