import { describe, expect, it } from 'vitest';
import { holder, trade, trader } from './__fixtures__/make.ts';
import { replayTape } from './ledger.ts';
import { mergePositions } from './merge.ts';

const tape = replayTape([trade('A', 'buy', 100, 1), trade('B', 'buy', 50, 2), trade('C', 'buy', 10, 3)]);
const byWallet = (list: ReturnType<typeof mergePositions>) => new Map(list.map((p) => [p.wallet, p]));

describe('mergePositions', () => {
  it('uses the tape alone when nothing else is known', () => {
    const p = byWallet(mergePositions({ tape })).get('A')!;
    expect(p).toMatchObject({ amount: 100, avgBuyUsd: 1, amountSource: 'tape', basisSource: 'tape' });
  });

  it('prefers a top holder for both amount and basis', () => {
    const p = byWallet(mergePositions({ tape, holders: [holder('A', 5000, 0.4)] })).get('A')!;
    expect(p).toMatchObject({ amount: 5000, avgBuyUsd: 0.4, amountSource: 'holder', basisSource: 'holder' });
  });

  it('fills a holder with no buy price from the tape and says so', () => {
    const p = byWallet(mergePositions({ tape, holders: [holder('A', 5000, null)] })).get('A')!;
    expect(p).toMatchObject({ amount: 5000, avgBuyUsd: 1, amountSource: 'holder', basisSource: 'tape' });
  });

  it('fills a holder with no buy price from a top trader before the tape', () => {
    const p = byWallet(mergePositions({ tape, holders: [holder('A', 5000, null)], traders: [trader('A', 0.7, null)] })).get('A')!;
    expect(p).toMatchObject({ amount: 5000, avgBuyUsd: 0.7, amountSource: 'holder', basisSource: 'trader' });
  });

  it('keeps holders nobody can price, with a null basis', () => {
    const p = byWallet(mergePositions({ tape, holders: [holder('POOL', 1e6, null, { label: 'Raydium' })] })).get('POOL')!;
    expect(p).toMatchObject({ avgBuyUsd: null, basisSource: null, label: 'Raydium' });
  });

  it('uses a trader balance when CoinGecko knows it', () => {
    const p = byWallet(mergePositions({ tape, traders: [trader('B', 1.5, 80)] })).get('B')!;
    expect(p).toMatchObject({ amount: 80, avgBuyUsd: 1.5, amountSource: 'trader', basisSource: 'trader' });
  });

  it("uses the tape's amount with the trader's average when the balance is unknown", () => {
    const p = byWallet(mergePositions({ tape, traders: [trader('B', 1.5, null)] })).get('B')!;
    expect(p).toMatchObject({ amount: 50, avgBuyUsd: 1.5, amountSource: 'tape', basisSource: 'trader' });
  });

  it('drops a wallet a trader record says has exited', () => {
    expect(byWallet(mergePositions({ tape, traders: [trader('C', 3, 0)] })).has('C')).toBe(false);
  });

  it('ignores traders with no balance and no tape position', () => {
    expect(byWallet(mergePositions({ tape, traders: [trader('Z', 9, null)] })).has('Z')).toBe(false);
  });

  it('sorts the largest positions first', () => {
    expect(mergePositions({ tape }).map((p) => p.wallet)).toEqual(['A', 'B', 'C']);
  });
});
