/**
 * Writes a snapshot to Solana: fetch a recent blockhash, build the memo transaction, hand it to
 * the wallet to sign and send, then wait until the network confirms it. The wallet is passed in
 * as a function so this runs (and is tested) without one.
 */
import { encodeBase58 } from '../solana/address.ts';
import { memoTransaction } from '../solana/memo.ts';
import type { RpcClient } from '../solana/rpc.ts';
import { encodeSnapshot, type Snapshot } from './payload.ts';

export type WriteStep = 'blockhash' | 'signing' | 'confirming';

export interface WriteOptions {
  onStep?: (step: WriteStep) => void;
  /** How long to wait for confirmation before handing back the signature anyway. Default 60 s. */
  timeoutMs?: number;
  /** Between status checks. Default 1.5 s. */
  pollMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export interface Written {
  signature: string;
  memo: string;
  /** False when the wait ran out: the transaction may still land, and the verify page will find it. */
  confirmed: boolean;
}

/** Thrown when the network says the transaction failed, as opposed to the wallet refusing it. */
export class SnapshotFailed extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotFailed';
  }
}

interface BlockhashResult {
  value: { blockhash: string; lastValidBlockHeight: number };
}
interface StatusResult {
  value: ({ confirmationStatus?: string | null; err: unknown } | null)[];
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function writeSnapshot(
  rpc: RpcClient,
  payer: string,
  snapshot: Snapshot,
  send: (transaction: Uint8Array) => Promise<Uint8Array>,
  opts: WriteOptions = {},
): Promise<Written> {
  const { onStep, timeoutMs = 60_000, pollMs = 1500, sleep = wait } = opts;
  const memo = encodeSnapshot(snapshot);

  onStep?.('blockhash');
  const { value } = await rpc.call<BlockhashResult>('getLatestBlockhash', [{ commitment: 'confirmed' }]);
  const tx = memoTransaction(payer, memo, value.blockhash);

  onStep?.('signing');
  const signature = encodeBase58(await send(tx));

  onStep?.('confirming');
  for (let waited = 0; waited < timeoutMs; waited += pollMs) {
    const { value: statuses } = await rpc.call<StatusResult>('getSignatureStatuses', [[signature]]);
    const s = statuses[0];
    if (s?.err) throw new SnapshotFailed(`The network rejected the snapshot: ${JSON.stringify(s.err).slice(0, 120)}`);
    if (s && (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized')) return { signature, memo, confirmed: true };
    await sleep(pollMs);
  }
  return { signature, memo, confirmed: false };
}
