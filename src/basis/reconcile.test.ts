import { describe, expect, it } from 'vitest';
import { holder } from './__fixtures__/make.ts';
import { reconcile } from './reconcile.ts';
import type { Position } from './types.ts';

const pos = (wallet: string, amount: number): Position => ({ wallet, amount, amountSource: 'tape', avgBuyUsd: 1, basisSource: 'tape', label: null });

describe('reconcile', () => {
  const holders = [holder('H1', 500, null), holder('H2', 100, null)];

  it('leaves positions alone without a holders list', () => {
    const r = reconcile([pos('A', 1e9)], null, 1000);
    expect(r).toMatchObject({ capped: 0, scale: 1 });
    expect(r.positions[0]!.amount).toBe(1e9);
  });

  it('caps an unlisted wallet at the smallest listed holder', () => {
    const r = reconcile([pos('H1', 500), pos('A', 300), pos('B', 50)], holders, 10_000);
    expect(r.capped).toBe(1);
    expect(r.positions.find((p) => p.wallet === 'A')!.amount).toBe(100);
    expect(r.positions.find((p) => p.wallet === 'B')!.amount).toBe(50);
    expect(r.positions.find((p) => p.wallet === 'H1')!.amount).toBe(500);
  });

  it('scales unlisted wallets down to fit the supply outside the list', () => {
    // 1000 supply, 600 listed, so at most 400 outside; 5 × 100 = 500 claimed.
    const r = reconcile([pos('H1', 500), pos('H2', 100), ...['A', 'B', 'C', 'D', 'E'].map((w) => pos(w, 100))], holders, 1000);
    expect(r.scale).toBeCloseTo(0.8);
    const outside = r.positions.filter((p) => !p.wallet.startsWith('H')).reduce((s, p) => s + p.amount, 0);
    expect(outside).toBeCloseTo(400);
    expect(r.positions.find((p) => p.wallet === 'H1')!.amount).toBe(500);
  });

  it('does not scale when the outside positions fit', () => {
    expect(reconcile([pos('A', 10)], holders, 1000).scale).toBe(1);
  });
});
