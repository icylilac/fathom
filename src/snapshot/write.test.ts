import { describe, expect, it, vi } from 'vitest';
import { decodeBase58 } from '../solana/address.ts';
import type { RpcClient } from '../solana/rpc.ts';
import type { Snapshot } from './payload.ts';
import { SnapshotFailed, writeSnapshot, type WriteStep } from './write.ts';

const PAYER = 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB';
const BLOCKHASH = 'EkSnNWid2cvwEVnVx9aBqawnmiCNiDgp3gUdkDPTKN1N';
const SIG = '49AA6SLEJBk9DUWBx8r7wFgmNAMtczR2niwE5LTjU88hTQtksBd9kdGaT43QP8jG5v5f7zGLi3LJaLpFBM22gdKP';

const snapshot: Snapshot = {
  mint: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk',
  symbol: 'USELESS',
  takenAt: 1765011234,
  priceUsd: 0.2,
  waterlineUsd: 0.31,
  underwaterPct: 62.4,
  underwaterSupplyPct: 40.1,
  knownPct: 71.2,
  confidence: 'good',
  walls: [],
  you: null,
};

/** A fake RPC: one blockhash, then the given statuses in turn (the last one repeats). */
function fakeRpc(statuses: ({ confirmationStatus: string | null; err: unknown } | null)[]) {
  const calls: { method: string; params: unknown[] }[] = [];
  let i = 0;
  const rpc: RpcClient = {
    async call<T>(method: string, params: unknown[]): Promise<T> {
      calls.push({ method, params });
      if (method === 'getLatestBlockhash') return { value: { blockhash: BLOCKHASH, lastValidBlockHeight: 1 } } as T;
      if (method === 'getSignatureStatuses') return { value: [statuses[Math.min(i++, statuses.length - 1)]] } as T;
      throw new Error(method);
    },
    get calls() {
      return calls.length;
    },
  };
  return { rpc, calls };
}

const sleep = vi.fn(async () => {});
const send = vi.fn(async (_tx: Uint8Array) => decodeBase58(SIG)!);

describe('writeSnapshot', () => {
  it('builds the memo transaction on a fresh blockhash and waits for confirmation', async () => {
    const { rpc, calls } = fakeRpc([null, { confirmationStatus: 'processed', err: null }, { confirmationStatus: 'confirmed', err: null }]);
    const steps: WriteStep[] = [];
    const out = await writeSnapshot(rpc, PAYER, snapshot, send, { onStep: (s) => steps.push(s), sleep });
    expect(out).toEqual({ signature: SIG, memo: expect.stringMatching(/^fathom\/1 mint=Dz9m/), confirmed: true });
    expect(steps).toEqual(['blockhash', 'signing', 'confirming']);
    expect(calls.map((c) => c.method)).toEqual(['getLatestBlockhash', 'getSignatureStatuses', 'getSignatureStatuses', 'getSignatureStatuses']);
    expect(calls[1]!.params).toEqual([[SIG]]);

    const tx = send.mock.calls.at(-1)![0];
    expect(tx.slice(65 + 68, 65 + 100)).toEqual(decodeBase58(BLOCKHASH));
    expect(new TextDecoder().decode(tx.slice(-out.memo.length))).toBe(out.memo);
  });

  it('accepts finalized as confirmed', async () => {
    const { rpc } = fakeRpc([{ confirmationStatus: 'finalized', err: null }]);
    expect((await writeSnapshot(rpc, PAYER, snapshot, send, { sleep })).confirmed).toBe(true);
  });

  it('throws SnapshotFailed when the network rejects it', async () => {
    const { rpc } = fakeRpc([{ confirmationStatus: 'processed', err: { InstructionError: [0, 'Custom'] } }]);
    await expect(writeSnapshot(rpc, PAYER, snapshot, send, { sleep })).rejects.toBeInstanceOf(SnapshotFailed);
  });

  it('hands back the signature unconfirmed when the wait runs out', async () => {
    const { rpc, calls } = fakeRpc([null]);
    const out = await writeSnapshot(rpc, PAYER, snapshot, send, { sleep, timeoutMs: 3000, pollMs: 1000 });
    expect(out.confirmed).toBe(false);
    expect(out.signature).toBe(SIG);
    expect(calls.filter((c) => c.method === 'getSignatureStatuses')).toHaveLength(3);
  });

  it('does not poll when the wallet refuses', async () => {
    const { rpc, calls } = fakeRpc([null]);
    const no = vi.fn(async () => {
      throw new Error('User rejected the request.');
    });
    await expect(writeSnapshot(rpc, PAYER, snapshot, no, { sleep })).rejects.toThrow(/rejected/);
    expect(calls.map((c) => c.method)).toEqual(['getLatestBlockhash']);
  });
});
