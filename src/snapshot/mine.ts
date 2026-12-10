/**
 * A wallet's own snapshots of one token, found from its recent signatures. RPC nodes return each
 * transaction's memo alongside its signature ("[63] fathom/1 mint=…"), so finding them costs one
 * call and no transaction reads.
 */
import type { RpcClient } from '../solana/rpc.ts';
import { decodeSnapshot, SNAPSHOT_TAG, type Snapshot } from './payload.ts';

export interface MySnapshot {
  signature: string;
  slot: number;
  blockTime: number | null;
  snapshot: Snapshot;
}

/** The memo text without the length prefix nodes put in front: "[63] fathom/1 …" → "fathom/1 …". Several memos come joined by "; ". */
export function memoTexts(memo: string): string[] {
  return memo
    .split(/;\s*(?=\[\d+\])/)
    .map((m) => m.replace(/^\s*\[\d+\]\s*/, '').trim())
    .filter(Boolean);
}

/** Picks the successful Fathom snapshots of `mint` out of a getSignaturesForAddress result, newest first. */
export function findSnapshots(result: unknown, mint: string): MySnapshot[] {
  if (!Array.isArray(result)) return [];
  const out: MySnapshot[] = [];
  for (const row of result as Record<string, unknown>[]) {
    if (row?.err != null || typeof row?.memo !== 'string' || typeof row.signature !== 'string') continue;
    for (const text of memoTexts(row.memo)) {
      if (!text.startsWith(SNAPSHOT_TAG)) continue;
      const d = decodeSnapshot(text);
      if (!d.ok || d.snapshot.mint !== mint) continue;
      out.push({
        signature: row.signature,
        slot: Number(row.slot) || 0,
        blockTime: typeof row.blockTime === 'number' ? row.blockTime : null,
        snapshot: d.snapshot,
      });
    }
  }
  return out.sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0));
}

/** The last 100 transactions a wallet signed, searched for its snapshots of `mint`. */
export async function mySnapshots(rpc: RpcClient, wallet: string, mint: string, limit = 100): Promise<MySnapshot[]> {
  const result = await rpc.call('getSignaturesForAddress', [wallet, { limit }]);
  return findSnapshots(result, mint);
}
