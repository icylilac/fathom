import { describe, expect, it } from 'vitest';
import { holder, trade, trader } from '../basis/__fixtures__/make.ts';
import type { CgClient, Query } from '../cg/client.ts';
import type { Candle, TokenMarket } from '../cg/types.ts';
import { HttpError } from '../lib/retry.ts';
import { fakeRpc, type FakeTx } from '../solana/__fixtures__/fakeRpc.ts';
import { joinCandles, loadPosition, type PositionProgress } from './position.ts';

const MINT = 'M1nt';
const WALLET = 'W';
const DAY = 86400;

const token: TokenMarket = {
  address: MINT,
  name: 'Test',
  symbol: 'TST',
  decimals: 6,
  image: null,
  priceUsd: 1,
  fdvUsd: null,
  marketCapUsd: null,
  totalSupply: 1e6,
  volume24hUsd: null,
  liquidityUsd: null,
};

const ohlcv = (price: number) => ({
  data: { attributes: { ohlcv_list: Array.from({ length: 10 }, (_, d) => [(100 - d) * DAY, price, price, price, price, 1]) } },
});

/** Answers daily candles: the token at $2, SOL at $50. */
function fakeCg(missing = false): CgClient & { log: Array<[string, Query]> } {
  const log: Array<[string, Query]> = [];
  return {
    log,
    get calls() {
      return log.length;
    },
    async get<T>(path: string, query: Query = {}) {
      log.push([path, query]);
      if (missing) throw new HttpError(404, 'not found');
      return (path.includes('So11111111111111111111111111111111111111112') ? ohlcv(50) : ohlcv(2)) as T;
    },
  };
}

const analysis = (over: Partial<{ holders: ReturnType<typeof holder>[]; traders: ReturnType<typeof trader>[]; trades: ReturnType<typeof trade>[] }> = {}) => ({
  token,
  holders: over.holders ?? [],
  traders: over.traders ?? [],
  trades: over.trades ?? [],
  candles: [] as Candle[],
});

const at = (day: number) => (95 * DAY + day * 3600) as number;

describe('loadPosition', () => {
  it('uses a top holder’s buy price and reads only the balance', async () => {
    const rpc = fakeRpc(WALLET, MINT, [{ address: 'ATA', amount: 400 }], []);
    const cg = fakeCg();
    const p = await loadPosition(rpc, cg, analysis({ holders: [holder(WALLET, 500, 0.4, { rank: 7 })] }), WALLET);
    expect(p).toMatchObject({ balance: 400, accounts: 1, avgBuyUsd: 0.4, source: 'holder', reconstruction: null });
    expect(p.listed.holderRank).toBe(7);
    expect(p.calls).toEqual({ rpc: 1, cg: 0 });
  });

  it('falls back to top traders, then the tape', async () => {
    const rpc = fakeRpc(WALLET, MINT, [{ address: 'ATA', amount: 10 }], []);
    expect((await loadPosition(rpc, fakeCg(), analysis({ traders: [trader(WALLET, 0.3, 10)] }), WALLET)).source).toBe('trader');
    const p = await loadPosition(rpc, fakeCg(), analysis({ trades: [trade(WALLET, 'buy', 10, 0.25)] }), WALLET);
    expect(p).toMatchObject({ source: 'tape', avgBuyUsd: 0.25 });
  });

  it('rebuilds the basis from RPC history when no list knows the wallet', async () => {
    const txs: FakeTx[] = [
      { signature: 'a', slot: 1, blockTime: at(1), account: 'ATA', before: 0, after: 100, usd: -150 },
      { signature: 'b', slot: 2, blockTime: at(2), account: 'ATA', before: 100, after: 200, sol: -2 },
      { signature: 'c', slot: 3, blockTime: at(3), account: 'ATA', before: 200, after: 150, usd: 120 },
    ];
    const rpc = fakeRpc(WALLET, MINT, [{ address: 'ATA', amount: 150 }], txs);
    const cg = fakeCg();
    const stages: PositionProgress['stage'][] = [];
    const p = await loadPosition(rpc, cg, analysis(), WALLET, { onProgress: (s) => stages.push(s.stage) });
    expect(p.source).toBe('rpc');
    // $1.50 for 100, then 2 SOL × $50 = $1.00 for 100; average $1.25.
    expect(p.avgBuyUsd).toBeCloseTo(1.25);
    expect(p.realizedUsd).toBeCloseTo(50 * (2.4 - 1.25));
    expect(p.reconstruction!.complete).toBe(true);
    expect(p.history!.reachedStart).toBe(true);
    expect(p.firstBuy).toBe(at(1) * 1000);
    expect(cg.log.map(([path]) => path.split('/')[4])).toEqual([MINT, 'So11111111111111111111111111111111111111112']);
    expect(stages[0]).toBe('balance');
    expect(stages).toContain('history');
    expect(stages.at(-1)).toBe('done');
  });

  it('skips SOL candles when nothing was paid in SOL', async () => {
    const txs: FakeTx[] = [{ signature: 'a', slot: 1, blockTime: at(1), account: 'ATA', before: 0, after: 100, usd: -150 }];
    const cg = fakeCg();
    await loadPosition(fakeRpc(WALLET, MINT, [{ address: 'ATA', amount: 100 }], txs), cg, analysis(), WALLET);
    expect(cg.log).toHaveLength(1);
  });

  it('still values transfers without candles as unpriced, rather than failing', async () => {
    const txs: FakeTx[] = [{ signature: 'a', slot: 1, blockTime: at(1), account: 'ATA', before: 0, after: 100 }];
    const p = await loadPosition(fakeRpc(WALLET, MINT, [{ address: 'ATA', amount: 100 }], txs), fakeCg(true), analysis(), WALLET);
    expect(p.source).toBeNull();
    expect(p.avgBuyUsd).toBeNull();
    expect(p.reconstruction!.unpricedBuys).toBe(100);
  });

  it('stops early for an empty wallet', async () => {
    const rpc = fakeRpc(WALLET, MINT, [], []);
    const p = await loadPosition(rpc, fakeCg(), analysis({ holders: [holder(WALLET, 500, 0.4)] }), WALLET);
    expect(p).toMatchObject({ balance: 0, accounts: 0, avgBuyUsd: null, source: null });
    expect(p.calls.rpc).toBe(1);
  });
});

describe('joinCandles', () => {
  it('uses daily candles only before the recent ones begin', () => {
    const c = (t: number) => ({ t, o: 1, h: 1, l: 1, c: 1, v: 1 });
    expect(joinCandles([c(0), c(86400), c(172800)], [c(100000), c(114400)]).map((x) => x.t)).toEqual([0, 86400, 100000, 114400]);
    expect(joinCandles([c(0)], [])).toHaveLength(1);
  });
});
