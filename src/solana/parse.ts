/**
 * Parses the three RPC answers Fathom reads: a wallet's token accounts for one mint, the
 * signatures on an account, and a transaction, reduced to what it did to one wallet's balances.
 * Pure, so the recorded fixtures pin the shapes down.
 */

export const WSOL_MINT = 'So11111111111111111111111111111111111111112';
/** Stablecoins counted as dollars when they are the other side of a swap. */
export const USD_MINTS = new Set(['EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB']);

const LAMPORTS = 1e9;

export interface TokenAccount {
  address: string;
  mint: string;
  owner: string;
  /** Whole tokens (already divided by decimals). */
  amount: number;
  decimals: number;
}

export interface SignatureInfo {
  signature: string;
  slot: number;
  /** Unix seconds, or null when the node doesn't know it. */
  blockTime: number | null;
  failed: boolean;
}

/** What one transaction did to one wallet: its token, SOL and dollar balances before and after. */
export interface TxChange {
  signature: string;
  slot: number;
  /** Milliseconds, or null without a block time. */
  time: number | null;
  failed: boolean;
  /** Wallet's balance of the token across its accounts for that mint, before and after. */
  tokenBefore: number;
  tokenAfter: number;
  /** Change in SOL, native plus wrapped, leaving out the fee and token-account rent. */
  sol: number;
  /** Change in USDC plus USDT. */
  usd: number;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null ? (v as Obj) : {});
const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};

/** Raw integer amount over decimals, which keeps precision that uiAmount (a float) can lose. */
function uiAmount(token: Obj): number {
  const decimals = num(token.decimals);
  if (typeof token.amount === 'string' && /^\d+$/.test(token.amount)) return Number(token.amount) / 10 ** decimals;
  return num(token.uiAmountString ?? token.uiAmount);
}

export function parseTokenAccounts(result: unknown): TokenAccount[] {
  const list = (obj(result).value ?? []) as unknown[];
  const out: TokenAccount[] = [];
  for (const row of list) {
    const r = obj(row);
    const info = obj(obj(obj(obj(r.account).data).parsed).info);
    const token = obj(info.tokenAmount);
    if (typeof r.pubkey !== 'string' || typeof info.mint !== 'string') continue;
    out.push({ address: r.pubkey, mint: info.mint, owner: String(info.owner ?? ''), amount: uiAmount(token), decimals: num(token.decimals) });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

export function parseSignatures(result: unknown): SignatureInfo[] {
  if (!Array.isArray(result)) return [];
  return result.map((row) => {
    const r = obj(row);
    return { signature: String(r.signature), slot: num(r.slot), blockTime: typeof r.blockTime === 'number' ? r.blockTime : null, failed: r.err != null };
  });
}

interface TokenBalance {
  index: number;
  mint: string;
  amount: number;
}

function ownerBalances(list: unknown, owner: string): TokenBalance[] {
  if (!Array.isArray(list)) return [];
  return list
    .map(obj)
    .filter((b) => b.owner === owner)
    .map((b) => ({ index: num(b.accountIndex), mint: String(b.mint), amount: uiAmount(obj(b.uiTokenAmount)) }));
}

const sum = (list: readonly TokenBalance[], keep: (b: TokenBalance) => boolean) => list.reduce((s, b) => s + (keep(b) ? b.amount : 0), 0);

/**
 * Reduces a `getTransaction` (jsonParsed) result to what it did to `owner` for `mint`, or null
 * when there is no transaction. Token balances come from pre/post token balances, which list
 * the owner of each token account. SOL is the owner's lamport change plus wrapped SOL, with the
 * fee added back when the owner paid it and the rent of token accounts opened or closed taken
 * out, so the SOL that moved is what the swap cost or paid.
 */
export function parseTxChange(result: unknown, owner: string, mint: string): TxChange | null {
  const tx = obj(result);
  const meta = obj(tx.meta);
  const message = obj(obj(tx.transaction).message);
  if (!Array.isArray(message.accountKeys)) return null;
  const keys = message.accountKeys.map((k) => (typeof k === 'string' ? k : String(obj(k).pubkey)));
  const signature = String((obj(tx.transaction).signatures as unknown[] | undefined)?.[0] ?? '');
  const pre = ownerBalances(meta.preTokenBalances, owner);
  const post = ownerBalances(meta.postTokenBalances, owner);
  const preLamports = (meta.preBalances ?? []) as number[];
  const postLamports = (meta.postBalances ?? []) as number[];

  let lamports = 0;
  const i = keys.indexOf(owner);
  if (i >= 0) {
    lamports = num(postLamports[i]) - num(preLamports[i]);
    if (i === 0) lamports += num(meta.fee);
  }
  // Rent: opening a token account locks lamports, closing one returns them. Neither is a price.
  const preIdx = new Set(pre.map((b) => b.index));
  const postIdx = new Set(post.map((b) => b.index));
  for (const b of post) {
    if (!preIdx.has(b.index)) lamports += num(postLamports[b.index]) - (b.mint === WSOL_MINT ? b.amount * LAMPORTS : 0);
  }
  for (const b of pre) {
    if (!postIdx.has(b.index)) lamports -= num(preLamports[b.index]) - (b.mint === WSOL_MINT ? b.amount * LAMPORTS : 0);
  }

  const wsol = sum(post, (b) => b.mint === WSOL_MINT) - sum(pre, (b) => b.mint === WSOL_MINT);
  const usd = sum(post, (b) => USD_MINTS.has(b.mint)) - sum(pre, (b) => USD_MINTS.has(b.mint));
  return {
    signature,
    slot: num(tx.slot),
    time: typeof tx.blockTime === 'number' ? tx.blockTime * 1000 : null,
    failed: meta.err != null,
    tokenBefore: sum(pre, (b) => b.mint === mint),
    tokenAfter: sum(post, (b) => b.mint === mint),
    sol: lamports / LAMPORTS + wsol,
    usd,
  };
}
