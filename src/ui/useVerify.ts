/**
 * Loads the verify page for one signature. A snapshot opened straight after it was saved may not
 * be readable yet, so a missing transaction is retried a few times before the page says so.
 */
import { useEffect, useState } from 'react';
import { cg } from '../cg/client.ts';
import { HttpError } from '../lib/retry.ts';
import { verifySnapshot, type Verification } from '../snapshot/verify.ts';
import { rpc } from '../solana/rpc.ts';

export type VerifyState = { status: 'loading'; tries: number } | { status: 'error'; message: string } | { status: 'ready'; verification: Verification };

export const MISSING_TRIES = 5;
const MISSING_WAIT_MS = 3000;

export function verifyError(err: unknown): string {
  const status = err instanceof HttpError ? err.status : (err as { status?: number }).status;
  if (status === 429) return 'The Solana RPC is rate-limiting right now. Try again in a minute.';
  if (status !== undefined && status >= 500) return 'The Solana RPC is having trouble right now. Try again shortly.';
  return 'Could not read this transaction. Try again.';
}

export function useVerify(signature: string, attempt = 0): VerifyState {
  const [state, setState] = useState<VerifyState>({ status: 'loading', tries: 1 });

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = (tries: number) => {
      setState({ status: 'loading', tries });
      verifySnapshot(rpc, cg, signature)
        .then((verification) => {
          if (!live) return;
          if (verification.status === 'missing' && tries < MISSING_TRIES) timer = setTimeout(() => run(tries + 1), MISSING_WAIT_MS);
          else setState({ status: 'ready', verification });
        })
        .catch((err: unknown) => live && setState({ status: 'error', message: verifyError(err) }));
    };
    run(1);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [signature, attempt]);

  return state;
}
