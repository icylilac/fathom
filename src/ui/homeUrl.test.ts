import { describe, expect, it } from 'vitest';
import { isHomePath } from './homeUrl.ts';

describe('isHomePath', () => {
  it('knows the home page and nothing else', () => {
    expect(isHomePath('/')).toBe(true);
    expect(isHomePath('/index.html')).toBe(true);
    expect(isHomePath('/boards')).toBe(false);
    expect(isHomePath('/token/abc')).toBe(false);
  });
});
