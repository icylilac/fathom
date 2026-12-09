/** Labels, errors and links for snapshots. Pure, so the wording is tested without a wallet. */
import { SnapshotFailed, type WriteStep } from '../snapshot/write.ts';
import { HttpError } from '../lib/retry.ts';

/** A transaction signature: 64 bytes in base58. */
export const SIGNATURE_RE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

export function stepLabel(step: WriteStep, wallet: string): string {
  if (step === 'blockhash') return 'Preparing the transaction…';
  if (step === 'signing') return `Approve the snapshot in ${wallet}…`;
  return 'Waiting for the network to confirm…';
}

/** Wallets word a cancelled request differently; these cover Phantom, Solflare and Backpack. */
const REJECTED = /reject|denied|declined|cancel|user (closed|aborted)/i;

export function writeError(err: unknown, wallet: string): string {
  const message = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: number } | null)?.code;
  // The network's own rejection comes first: its message says "rejected" too.
  if (err instanceof SnapshotFailed) return `${message}. No fee beyond the network's was taken.`;
  if (code === 4001 || REJECTED.test(message)) return `You cancelled the snapshot in ${wallet}. Nothing was written.`;
  if (/insufficient|no record of a prior credit|AccountNotFound|InvalidAccountForFee/i.test(message))
    return `This wallet needs a little SOL to pay the network fee (about 0.000005 SOL).`;
  if (err instanceof HttpError && err.status === 429) return 'The Solana RPC is rate-limiting right now. Try again in a minute.';
  if (/cannot send/.test(message)) return `${wallet} can't send transactions from this page. Try Phantom, Solflare or Backpack.`;
  return `The snapshot didn't go through: ${message.slice(0, 140)}`;
}

/** The public page for a snapshot. */
export function verifyPath(signature: string): string {
  return `/verify/${signature}`;
}

/** The signature in a /verify/<signature> path, or null. */
export function readVerifyPath(pathname: string): string | null {
  const m = /^\/verify\/([^/]+)\/?$/.exec(pathname);
  return m && SIGNATURE_RE.test(m[1]!) ? m[1]! : null;
}

/** /verify on its own: the page where a signature is pasted in. */
export function isVerifyHome(pathname: string): boolean {
  return /^\/verify\/?$/.test(pathname);
}

/** A pasted signature, or an explorer or Fathom link to one, as a bare signature; null if none. */
export function parseSignature(input: string): string | null {
  const s = input.trim();
  const m = /(?:\/tx\/|\/verify\/)([1-9A-HJ-NP-Za-km-z]+)/.exec(s);
  const sig = m ? m[1]! : s;
  return SIGNATURE_RE.test(sig) ? sig : null;
}

export function explorerTx(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}`;
}

export function explorerAddress(address: string): string {
  return `https://explorer.solana.com/address/${address}`;
}
