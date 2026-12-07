import { describe, expect, it } from 'vitest';
import { encodeBase58 } from '../solana/address.ts';
import { MEMO_V1_PROGRAM } from '../solana/memo.ts';
import type { RpcClient } from '../solana/rpc.ts';
import tx from './__fixtures__/memo_tx.json';
import { parseSnapshotTx, readSnapshot } from './read.ts';

/**
 * The fixture follows getTransaction's jsonParsed shape for a legacy memo transaction. Its memo,
 * log lines and compute units are from simulating the snapshot on mainnet.
 */
const MEMO = tx.transaction.message.instructions[0]!.parsed;

/** The fixture with its instructions or meta swapped out. */
function withTx(over: { instructions?: unknown[]; err?: unknown; accountKeys?: unknown[] }) {
  return {
    ...tx,
    meta: { ...tx.meta, err: over.err ?? null },
    transaction: {
      ...tx.transaction,
      message: {
        ...tx.transaction.message,
        instructions: over.instructions ?? tx.transaction.message.instructions,
        accountKeys: over.accountKeys ?? tx.transaction.message.accountKeys,
      },
    },
  };
}

describe('parseSnapshotTx', () => {
  it('finds the snapshot, its signer and the block time', () => {
    const r = parseSnapshotTx(tx);
    expect(r.status).toBe('found');
    if (r.status !== 'found') return;
    expect(r.signer).toBe('J15hSf6ESpXbtiLxKxZowtd4pbZyJswJ65KdSqBv5Nci');
    expect(r.blockTime).toBe(1796612590);
    expect(r.slot).toBe(389211045);
    expect(r.memo).toBe(MEMO);
    expect(r.snapshot).toMatchObject({ symbol: 'USELESS', takenAt: 1796612567, waterlineUsd: 0.1071, confidence: 'low' });
    expect(r.snapshot.walls).toHaveLength(3);
  });

  it('reads a memo left as raw base58 data, and the first Memo program', () => {
    const raw = { programId: MEMO_V1_PROGRAM, accounts: [], data: encodeBase58(new TextEncoder().encode(MEMO)) };
    const r = parseSnapshotTx(withTx({ instructions: [raw] }));
    expect(r.status === 'found' && r.memo).toBe(MEMO);
  });

  it('skips other memos and instructions to find the Fathom one', () => {
    const other = { parsed: 'gm', program: 'spl-memo', programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' };
    const transfer = { program: 'system', programId: '11111111111111111111111111111111', parsed: { type: 'transfer', info: {} } };
    const r = parseSnapshotTx(withTx({ instructions: [transfer, other, ...tx.transaction.message.instructions] }));
    expect(r.status).toBe('found');
  });

  it('says why a transaction is not a snapshot', () => {
    expect(parseSnapshotTx(null)).toEqual({ status: 'missing' });
    expect(parseSnapshotTx(withTx({ err: { InstructionError: [0, 'Custom'] } }))).toEqual({ status: 'failed' });
    expect(parseSnapshotTx(withTx({ instructions: [] }))).toEqual({ status: 'not-snapshot', reason: 'This transaction has no memo', memo: null });
    const gm = { parsed: 'gm', program: 'spl-memo', programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr' };
    expect(parseSnapshotTx(withTx({ instructions: [gm] }))).toEqual({ status: 'not-snapshot', reason: 'Not a Fathom snapshot', memo: 'gm' });
  });

  it('does not take a memo program look-alike', () => {
    const fake = { ...tx.transaction.message.instructions[0], programId: 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB' };
    expect(parseSnapshotTx(withTx({ instructions: [fake] })).status).toBe('not-snapshot');
  });

  it('refuses a snapshot with no signer', () => {
    const keys = tx.transaction.message.accountKeys.map((k) => ({ ...k, signer: false }));
    expect(parseSnapshotTx(withTx({ accountKeys: keys })).status).toBe('not-snapshot');
  });
});

describe('readSnapshot', () => {
  it('asks for the transaction in jsonParsed, version 1 included', async () => {
    const seen: unknown[][] = [];
    const rpc: RpcClient = {
      async call<T>(_m: string, params: unknown[]) {
        seen.push(params);
        return tx as T;
      },
      calls: 0,
    };
    expect((await readSnapshot(rpc, 'SIG')).status).toBe('found');
    expect(seen[0]).toEqual(['SIG', { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }]);
  });
});
