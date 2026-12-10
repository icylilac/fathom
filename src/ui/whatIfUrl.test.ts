import { describe, expect, it } from 'vitest';
import { readAt, withAt } from './whatIfUrl.ts';

describe('what-if link', () => {
  it('reads a positive price and ignores anything else', () => {
    expect(readAt('?mint=x&at=0.0042')).toBe(0.0042);
    expect(readAt('?at=1e-7')).toBe(1e-7);
    expect(readAt('?at=')).toBeNull();
    expect(readAt('?at=-1')).toBeNull();
    expect(readAt('?at=abc')).toBeNull();
    expect(readAt('?mint=x')).toBeNull();
  });

  it('writes four significant digits and keeps the other parameters', () => {
    expect(withAt('?mint=x&view=waterline', 0.004237891)).toBe('?mint=x&view=waterline&at=0.004238');
    expect(withAt('?mint=x&at=2', null)).toBe('?mint=x');
    expect(withAt('?at=2', null)).toBe('');
  });
});
