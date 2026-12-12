import { describe, expect, it } from 'vitest';
import { tokenHref } from './tokenUrl.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';

describe('tokenHref', () => {
  it('opens the token view, with extra parameters and a section', () => {
    expect(tokenHref(BONK)).toBe(`/?mint=${BONK}&view=waterline`);
    expect(tokenHref(BONK, { wallet: 'abc' }, 'alerts')).toBe(`/?mint=${BONK}&view=waterline&wallet=abc#alerts`);
    expect(tokenHref(BONK, {}, '#exit')).toBe(`/?mint=${BONK}&view=waterline#exit`);
  });
});
