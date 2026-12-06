import { describe, expect, it } from 'vitest';
import { readExit, withExit } from './exitUrl.ts';

describe('readExit', () => {
  it('reads the side and size', () => {
    expect(readExit('?mint=x&exit=buy&size=2500')).toEqual({ side: 'buy', sizeUsd: 2500 });
  });

  it('defaults to selling at the default size, and ignores junk', () => {
    expect(readExit('?mint=x')).toEqual({ side: 'sell', sizeUsd: null });
    expect(readExit('?exit=dump&size=-4')).toEqual({ side: 'sell', sizeUsd: null });
    expect(readExit('?size=abc')).toEqual({ side: 'sell', sizeUsd: null });
    expect(readExit('?size=1e12')).toEqual({ side: 'sell', sizeUsd: null });
  });
});

describe('withExit', () => {
  it('keeps the other parameters and leaves out the defaults', () => {
    expect(withExit('?mint=x&view=waterline', { side: 'buy', sizeUsd: 1000 })).toBe('?mint=x&view=waterline&exit=buy&size=1000');
    expect(withExit('?mint=x&exit=buy&size=1000', { side: 'sell', sizeUsd: null })).toBe('?mint=x');
    expect(withExit('', { side: 'sell', sizeUsd: null })).toBe('');
  });

  it('rounds the size to cents', () => {
    expect(withExit('', { side: 'sell', sizeUsd: 1234.5678 })).toBe('?size=1234.57');
  });
});
