/**
 * Reads a wallet's history in one token from Solana RPC, within a fixed budget.
 *
 * Every transfer or swap of the token touches one of the wallet's token accounts, so the
 * signatures on those accounts are the wallet's full history in it. We list them newest first,
 * then read transactions newest first until we reach one where the wallet held none of the
 * token beforehand. Under average cost nothing before that moment affects the basis of what it
 * holds now, so the reconstruction is complete without reading the rest.
 */
import { parseSignatures, parseTxChange, type SignatureInfo, type TokenAccount, type TxChange } from './parse.ts';
import type { RpcClient } from './rpc.ts';

export interface HistoryOptions {
  /** Token accounts to follow, largest first. Default 3. */
  maxAccounts?: number;
  /** Signatures to list across those accounts. Default 300. */
  maxSignatures?: number;
  /** Transactions to read. Default 40: each is one RPC call, and public mainnet allows a few a second. */
  maxTransactions?: number;
  /** Transactions read at once. Default 4. */
  batch?: number;
  onProgress?: (read: number, total: number) => void;
}

export interface WalletHistory {
  /** Token accounts followed, and how many were left out by `maxAccounts`. */
  accounts: string[];
  skippedAccounts: number;
  /** Successful transactions found on those accounts. */
  signatures: number;
  /** True when the account listing stopped at `maxSignatures` with more left. */
  moreSignatures: boolean;
  /** Transactions read, newest first. */
  changes: TxChange[];
  /** True when we reached a point where the wallet held none of the token, or read everything there was. */
  reachedStart: boolean;
  /** Transactions read (the length of `changes`, kept when the changes themselves are dropped). */
  read: number;
}

const PAGE = 100;
const ZERO = 1e-9;

async function listSignatures(rpc: RpcClient, account: string, max: number): Promise<{ list: SignatureInfo[]; more: boolean }> {
  const list: SignatureInfo[] = [];
  let before: string | undefined;
  for (;;) {
    const limit = Math.min(PAGE, max - list.length);
    const page = parseSignatures(await rpc.call('getSignaturesForAddress', [account, { limit, before, commitment: 'confirmed' }]));
    list.push(...page);
    if (page.length < limit) return { list, more: false };
    if (list.length >= max) return { list, more: true };
    before = page[page.length - 1]!.signature;
  }
}

export async function fetchWalletHistory(
  rpc: RpcClient,
  owner: string,
  mint: string,
  tokenAccounts: readonly TokenAccount[],
  opts: HistoryOptions = {},
): Promise<WalletHistory> {
  const { maxAccounts = 3, maxSignatures = 300, maxTransactions = 40, batch = 4, onProgress } = opts;
  const followed = [...tokenAccounts].sort((a, b) => b.amount - a.amount).slice(0, maxAccounts);

  const seen = new Map<string, SignatureInfo>();
  let moreSignatures = false;
  const share = Math.max(1, Math.floor(maxSignatures / Math.max(1, followed.length)));
  for (const a of followed) {
    const { list, more } = await listSignatures(rpc, a.address, share);
    moreSignatures ||= more;
    for (const s of list) if (!s.failed) seen.set(s.signature, s);
  }
  const sigs = [...seen.values()].sort((a, b) => b.slot - a.slot);

  // With one account, a transaction that started from zero proves we have every fill that matters.
  // With several, one account's zero says nothing about the others, so only reading everything counts.
  const single = followed.length === 1;
  const todo = sigs.slice(0, maxTransactions);
  let changes: TxChange[] = [];
  let start: TxChange | null = null;
  for (let i = 0; i < todo.length && !start; i += batch) {
    const part = todo.slice(i, i + batch);
    const results = await Promise.all(
      part.map((s) => rpc.call('getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1, commitment: 'confirmed' }])),
    );
    for (const r of results) {
      const c = parseTxChange(r, owner, mint);
      if (!c) continue;
      changes.push(c);
      if (single && !start && !c.failed && c.tokenBefore < ZERO && c.tokenAfter > ZERO) start = c;
    }
    onProgress?.(Math.min(i + batch, todo.length), todo.length);
  }
  // Anything older than the start was sold off before it and doesn't touch today's basis.
  const first = start;
  if (first) changes = changes.filter((c) => c.slot >= first.slot);
  let reachedStart = start !== null;
  if (!reachedStart && !moreSignatures && todo.length === sigs.length && followed.length === tokenAccounts.length) reachedStart = true;

  return {
    accounts: followed.map((a) => a.address),
    skippedAccounts: tokenAccounts.length - followed.length,
    signatures: sigs.length,
    moreSignatures,
    changes,
    read: changes.length,
    reachedStart,
  };
}
