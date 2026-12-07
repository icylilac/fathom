/**
 * Reads a snapshot back from its transaction signature: finds the memo, checks it is a Fathom
 * snapshot, and says who signed it and when the network recorded it. The block time comes from
 * the chain, not from the memo, so it can't be backdated.
 */
import { decodeBase58 } from '../solana/address.ts';
import { MEMO_PROGRAM, MEMO_V1_PROGRAM } from '../solana/memo.ts';
import type { RpcClient } from '../solana/rpc.ts';
import { decodeSnapshot, type Snapshot } from './payload.ts';

export type ReadResult =
  | { status: 'found'; snapshot: Snapshot; memo: string; signer: string; blockTime: number | null; slot: number }
  /** The network has no such transaction (yet: a fresh one can take a few seconds). */
  | { status: 'missing' }
  /** The transaction exists but failed, so its memo was never recorded. */
  | { status: 'failed' }
  | { status: 'not-snapshot'; reason: string; memo: string | null };

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null ? (v as Obj) : {});
const MEMO_PROGRAMS = new Set([MEMO_PROGRAM, MEMO_V1_PROGRAM]);

/** The memo text of one instruction, from its parsed form or its raw base58 data. */
function memoText(ix: Obj): string | null {
  if (!MEMO_PROGRAMS.has(ix.programId as string)) return null;
  if (typeof ix.parsed === 'string') return ix.parsed;
  if (typeof ix.data === 'string') {
    const bytes = decodeBase58(ix.data);
    if (bytes) return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return null;
}

/** Pure, for a getTransaction result in jsonParsed encoding (null when the node has none). */
export function parseSnapshotTx(result: unknown): ReadResult {
  if (result === null || result === undefined) return { status: 'missing' };
  const r = obj(result);
  if (obj(r.meta).err) return { status: 'failed' };

  const message = obj(obj(r.transaction).message);
  const keys = Array.isArray(message.accountKeys) ? message.accountKeys.map(obj) : [];
  const signer = keys.find((k) => k.signer === true)?.pubkey;
  const memos = (Array.isArray(message.instructions) ? message.instructions : []).map((ix) => memoText(obj(ix))).filter((m): m is string => m !== null);

  if (!memos.length) return { status: 'not-snapshot', reason: 'This transaction has no memo', memo: null };
  // A transaction can carry several memos; the first Fathom one wins.
  let first: { reason: string; memo: string } | null = null;
  for (const memo of memos) {
    const d = decodeSnapshot(memo);
    if (d.ok) {
      if (typeof signer !== 'string') return { status: 'not-snapshot', reason: 'The transaction has no signer', memo };
      return {
        status: 'found',
        snapshot: d.snapshot,
        memo,
        signer,
        blockTime: typeof r.blockTime === 'number' ? r.blockTime : null,
        slot: typeof r.slot === 'number' ? r.slot : 0,
      };
    }
    first ??= { reason: d.reason, memo };
  }
  return { status: 'not-snapshot', ...first! };
}

export async function readSnapshot(rpc: RpcClient, signature: string): Promise<ReadResult> {
  const result = await rpc.call<unknown>('getTransaction', [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }]);
  return parseSnapshotTx(result);
}
