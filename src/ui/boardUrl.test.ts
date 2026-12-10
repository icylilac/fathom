import { describe, expect, it } from 'vitest';
import { NO_FILTERS } from './boardView.ts';
import { boardSearch, cameFromBoard, DEFAULT_QUERY, isBoardPath, readBoardQuery, tokenHref } from './boardUrl.ts';

const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';

describe('board URL', () => {
  it('matches /board with or without a trailing slash', () => {
    expect(isBoardPath('/board')).toBe(true);
    expect(isBoardPath('/board/')).toBe(true);
    expect(isBoardPath('/boards')).toBe(false);
    expect(isBoardPath('/')).toBe(false);
  });

  it('reads the window, the sort and the low-coverage choice, falling back to defaults', () => {
    expect(readBoardQuery('')).toEqual(DEFAULT_QUERY);
    expect(readBoardQuery('?d=1h&sort=gap&low=hide')).toEqual({ duration: '1h', sort: 'gap', hideLow: true, filters: NO_FILTERS });
    expect(readBoardQuery('?d=7d&sort=price')).toEqual(DEFAULT_QUERY);
  });

  it('writes only what differs from the defaults, and reads back what it wrote', () => {
    expect(boardSearch(DEFAULT_QUERY)).toBe('');
    const q = { duration: '24h', sort: 'wall', hideLow: true, filters: NO_FILTERS } as const;
    expect(boardSearch(q)).toBe('?d=24h&sort=wall&low=hide');
    expect(readBoardQuery(boardSearch(q))).toEqual(q);
  });

  it('keeps the filters in the link', () => {
    const q = { ...DEFAULT_QUERY, filters: { age: '7d', cap: 'small', nearWall: true, goodOnly: true } } as const;
    expect(boardSearch(q)).toBe('?age=7d&cap=small&wall=near&cov=good');
    expect(readBoardQuery(boardSearch(q))).toEqual(q);
    expect(readBoardQuery('?age=1y&cap=huge').filters).toEqual(NO_FILTERS);
  });

  it("links a token's full view and marks the way back", () => {
    const href = tokenHref(MINT);
    expect(href).toBe(`/?mint=${MINT}&view=waterline&from=board`);
    expect(cameFromBoard(href.slice(1))).toBe(true);
    expect(cameFromBoard(`?mint=${MINT}&view=waterline`)).toBe(false);
  });
});
