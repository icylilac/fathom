import { describe, expect, it } from 'vitest';
import type { SearchHit } from './parse.ts';
import { listModel, moveActive, shortMint } from './options.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const hit = (symbol: string): SearchHit => ({
  mint: `${symbol}${BONK.slice(symbol.length)}`,
  symbol,
  name: symbol,
  image: null,
  priceUsd: 1,
  change24h: 0,
  marketCapUsd: null,
  fdvUsd: null,
  liquidityUsd: 1,
  volume24hUsd: 1,
  pools: 1,
});

describe('listModel', () => {
  it('offers recent tokens before anything is typed, and nothing when there are none', () => {
    const m = listModel({ status: 'idle' }, [{ mint: BONK, symbol: 'Bonk', name: 'Bonk', image: null, at: 1 }]);
    expect(m.heading).toBe('Recent');
    expect(m.options.map((o) => [o.kind, o.symbol])).toEqual([['recent', 'Bonk']]);
    expect(listModel({ status: 'idle' }, [])).toEqual({ heading: null, options: [], note: null });
  });

  it('offers to open a pasted address, named if it was opened before', () => {
    expect(listModel({ status: 'address', mint: BONK }, []).options[0]!.name).toBe('Open DezX…B263');
    expect(listModel({ status: 'address', mint: BONK }, [{ mint: BONK, symbol: 'Bonk', name: 'Bonk', image: null, at: 1 }]).options[0]!.name).toBe('Bonk');
  });

  it('lists hits, says when it is searching, and when nothing matched', () => {
    expect(listModel({ status: 'ready', query: 'b', hits: [hit('B1'), hit('B2')] }, []).options.map((o) => o.symbol)).toEqual(['B1', 'B2']);
    expect(listModel({ status: 'loading', query: 'bo', hits: [] }, []).note).toBe('Searching for “bo”…');
    // While the next search runs, the last hits stay and no note covers them.
    expect(listModel({ status: 'loading', query: 'bon', hits: [hit('B1')] }, []).note).toBeNull();
    expect(listModel({ status: 'ready', query: 'zz', hits: [] }, []).note).toMatch(/No Solana token called “zz”/);
    expect(listModel({ status: 'error', query: 'zz', message: 'down' }, []).note).toBe('down');
  });
});

describe('moveActive', () => {
  it('moves down and up, and wraps at both ends', () => {
    expect(moveActive(-1, 3, 'ArrowDown')).toBe(0);
    expect(moveActive(2, 3, 'ArrowDown')).toBe(0);
    expect(moveActive(0, 3, 'ArrowUp')).toBe(2);
    expect(moveActive(-1, 3, 'ArrowUp')).toBe(2);
    expect(moveActive(0, 0, 'ArrowDown')).toBe(-1);
  });
});

describe('shortMint', () => {
  it('keeps four characters at each end', () => {
    expect(shortMint(BONK)).toBe('DezX…B263');
  });
});
