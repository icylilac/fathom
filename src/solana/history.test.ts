import { describe, expect, it } from 'vitest';
import { fakeRpc, type FakeTx } from './__fixtures__/fakeRpc.ts';
import { fetchWalletHistory } from './history.ts';

const OWNER = 'W';
const MINT = 'M';

/** A wallet that bought from zero, sold out, bought again twice, and received a transfer. */
function story(): FakeTx[] {
  return [
    { signature: 'a', slot: 1, blockTime: 100, account: 'ATA', before: 0, after: 50, usd: -50 },
    { signature: 'b', slot: 2, blockTime: 200, account: 'ATA', before: 50, after: 0, usd: 80 },
    { signature: 'c', slot: 3, blockTime: 300, account: 'ATA', before: 0, after: 100, usd: -100 },
    { signature: 'd', slot: 4, blockTime: 400, account: 'ATA', before: 100, after: 300, sol: -1 },
    { signature: 'e', slot: 5, blockTime: 500, account: 'ATA', before: 300, after: 301 },
  ];
}

describe('fetchWalletHistory', () => {
  it('reads newest first and stops where the wallet last started from zero', async () => {
    const rpc = fakeRpc(OWNER, MINT, [{ address: 'ATA', amount: 301 }], story());
    const h = await fetchWalletHistory(rpc, OWNER, MINT, [{ address: 'ATA', mint: MINT, owner: OWNER, amount: 301, decimals: 6 }], { batch: 1 });
    expect(h.changes.map((c) => c.signature)).toEqual(['e', 'd', 'c']);
    expect(h.reachedStart).toBe(true);
    expect(h.signatures).toBe(5);
    // Three transactions, not five: the round trip before 'c' doesn't matter.
    expect(rpc.log.filter(([m]) => m === 'getTransaction')).toHaveLength(3);
  });

  it('drops anything older than the start when a batch overshoots it', async () => {
    const rpc = fakeRpc(OWNER, MINT, [{ address: 'ATA', amount: 301 }], story());
    const h = await fetchWalletHistory(rpc, OWNER, MINT, [{ address: 'ATA', mint: MINT, owner: OWNER, amount: 301, decimals: 6 }], { batch: 4 });
    expect(h.changes.map((c) => c.signature)).toEqual(['e', 'd', 'c']);
  });

  it('stops at the transaction cap and says the start was not reached', async () => {
    const rpc = fakeRpc(OWNER, MINT, [{ address: 'ATA', amount: 301 }], story());
    const h = await fetchWalletHistory(rpc, OWNER, MINT, [{ address: 'ATA', mint: MINT, owner: OWNER, amount: 301, decimals: 6 }], {
      maxTransactions: 2,
      batch: 2,
    });
    expect(h.changes).toHaveLength(2);
    expect(h.reachedStart).toBe(false);
  });

  it('pages signatures and reports when the listing was cut short', async () => {
    const txs: FakeTx[] = Array.from({ length: 250 }, (_, i) => ({
      signature: `s${i}`,
      slot: i + 1,
      blockTime: i,
      account: 'ATA',
      before: i,
      after: i + 1,
    }));
    const rpc = fakeRpc(OWNER, MINT, [{ address: 'ATA', amount: 250 }], txs);
    const h = await fetchWalletHistory(rpc, OWNER, MINT, [{ address: 'ATA', mint: MINT, owner: OWNER, amount: 250, decimals: 6 }], {
      maxSignatures: 150,
      maxTransactions: 3,
    });
    expect(h.signatures).toBe(150);
    expect(h.moreSignatures).toBe(true);
    expect(rpc.log.filter(([m]) => m === 'getSignaturesForAddress').map(([, p]) => (p[1] as { limit: number }).limit)).toEqual([100, 50]);
  });

  it('counts reading every transaction as complete', async () => {
    const txs: FakeTx[] = [{ signature: 'x', slot: 1, blockTime: 1, account: 'ATA', before: 5, after: 8, usd: -3 }];
    const rpc = fakeRpc(OWNER, MINT, [{ address: 'ATA', amount: 8 }], txs);
    const h = await fetchWalletHistory(rpc, OWNER, MINT, [{ address: 'ATA', mint: MINT, owner: OWNER, amount: 8, decimals: 6 }]);
    expect(h.reachedStart).toBe(true);
  });

  it('follows the largest accounts and says how many it skipped', async () => {
    const accounts = ['A1', 'A2', 'A3', 'A4'].map((address, i) => ({ address, mint: MINT, owner: OWNER, amount: i + 1, decimals: 6 }));
    const txs: FakeTx[] = accounts.map((a, i) => ({ signature: `t${i}`, slot: i + 1, blockTime: i, account: a.address, before: 0, after: a.amount }));
    const rpc = fakeRpc(OWNER, MINT, accounts, txs);
    const h = await fetchWalletHistory(rpc, OWNER, MINT, accounts, { maxAccounts: 2 });
    expect(h.accounts).toEqual(['A4', 'A3']);
    expect(h.skippedAccounts).toBe(2);
    // With several accounts, one starting from zero doesn't prove the others did.
    expect(h.changes).toHaveLength(2);
    expect(h.reachedStart).toBe(false);
  });
});
