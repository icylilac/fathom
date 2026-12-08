import { describe, expect, it } from 'vitest';
import type { Entry } from '../board/load.ts';
import { trending } from '../board/__fixtures__/make.ts';
import { HttpError } from '../lib/retry.ts';
import { boardError, boardProgress } from './useBoard.ts';

describe('boardError', () => {
  it('words the failures of the trending list', () => {
    expect(boardError(new HttpError(404, 'x'))).toMatch(/no trending list/);
    expect(boardError(new HttpError(429, 'x'))).toMatch(/Rate-limited/);
    expect(boardError(new Error('network'))).toBe('Could not load the trending list. Try again.');
  });
});

describe('boardProgress', () => {
  it('counts finished and failed tokens as done', () => {
    const entries: Entry[] = [
      { status: 'pending', token: trending('a') },
      { status: 'failed', token: trending('b'), httpStatus: 500 },
      { status: 'pending', token: trending('c') },
    ];
    expect(boardProgress(entries)).toEqual({ done: 1, total: 3 });
  });
});
