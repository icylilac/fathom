/** A scripted RPC for history and loader tests: a wallet's token accounts and a list of balance changes. */
import type { RpcClient } from '../rpc.ts';

export interface FakeTx {
  signature: string;
  slot: number;
  /** Unix seconds. */
  blockTime: number;
  /** Token account that the change happened on. */
  account: string;
  before: number;
  after: number;
  /** SOL the wallet paid (negative) or received, and USDC likewise. */
  sol?: number;
  usd?: number;
}

export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

/** Builds a jsonParsed-like transaction that `parseTxChange` reads the way it reads a real one. */
export function txJson(t: FakeTx, owner: string, mint: string) {
  const bal = (amount: number, m: string, index: number) => ({
    accountIndex: index,
    mint: m,
    owner,
    uiTokenAmount: { amount: String(Math.round(amount * 1e6)), decimals: 6 },
  });
  const lamports = Math.round((t.sol ?? 0) * 1e9);
  return {
    slot: t.slot,
    blockTime: t.blockTime,
    transaction: { signatures: [t.signature], message: { accountKeys: [{ pubkey: owner }, { pubkey: t.account }, { pubkey: 'USDCATA' }] } },
    meta: {
      err: null,
      fee: 5000,
      preBalances: [100e9, 2039280, 2039280],
      postBalances: [100e9 + lamports - 5000, 2039280, 2039280],
      preTokenBalances: [bal(t.before, mint, 1), bal(1000, USDC, 2)],
      postTokenBalances: [bal(t.after, mint, 1), bal(1000 + (t.usd ?? 0), USDC, 2)],
    },
  };
}

export interface FakeRpc extends RpcClient {
  log: Array<[string, unknown[]]>;
}

export function fakeRpc(owner: string, mint: string, accounts: Array<{ address: string; amount: number }>, txs: FakeTx[]): FakeRpc {
  const log: Array<[string, unknown[]]> = [];
  return {
    log,
    get calls() {
      return log.length;
    },
    async call<T>(method: string, params: unknown[]): Promise<T> {
      log.push([method, params]);
      if (method === 'getTokenAccountsByOwner') {
        return {
          value: accounts.map((a) => ({
            pubkey: a.address,
            account: { data: { parsed: { info: { mint, owner, tokenAmount: { amount: String(Math.round(a.amount * 1e6)), decimals: 6 } } } } },
          })),
        } as T;
      }
      if (method === 'getSignaturesForAddress') {
        const [account, opts] = params as [string, { limit: number; before?: string }];
        const mine = txs.filter((t) => t.account === account).sort((a, b) => b.slot - a.slot);
        const from = opts.before ? mine.findIndex((t) => t.signature === opts.before) + 1 : 0;
        return mine.slice(from, from + opts.limit).map((t) => ({ signature: t.signature, slot: t.slot, blockTime: t.blockTime, err: null })) as T;
      }
      if (method === 'getTransaction') {
        const t = txs.find((x) => x.signature === params[0]);
        return (t ? txJson(t, owner, mint) : null) as T;
      }
      throw new Error(`unexpected ${method}`);
    },
  };
}
