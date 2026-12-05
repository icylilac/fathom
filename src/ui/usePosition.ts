/** Loads a wallet's position in the analysed token, with progress through its history and readable errors. */
import { useEffect, useState } from 'react';
import type { Analysis } from '../analysis/load.ts';
import { loadPosition, type PositionProgress, type WalletPosition } from '../analysis/position.ts';
import { cg } from '../cg/client.ts';
import { HttpError } from '../lib/retry.ts';
import { rpc, RpcError } from '../solana/rpc.ts';

export type PositionState =
  | { status: 'idle' }
  | { status: 'loading'; progress: PositionProgress | null }
  | { status: 'error'; message: string }
  | { status: 'ready'; position: WalletPosition };

export function positionError(err: unknown): string {
  if (err instanceof RpcError) return 'The Solana RPC could not read this wallet. Check the address and try again.';
  const status = err instanceof HttpError ? err.status : (err as { status?: number }).status;
  if (status === 429) return 'The Solana RPC is rate-limiting lookups right now. Try again in a minute.';
  if (status === 403 || status === 400) return 'The RPC proxy refused this lookup.';
  if (status !== undefined && status >= 500) return 'The Solana RPC is having trouble right now. Try again shortly.';
  return 'Could not load this wallet. Try again.';
}

export function usePosition(analysis: Analysis, wallet: string | null, attempt = 0): PositionState {
  const [state, setState] = useState<PositionState>({ status: 'idle' });

  useEffect(() => {
    if (!wallet) {
      setState({ status: 'idle' });
      return;
    }
    let live = true;
    setState({ status: 'loading', progress: null });
    loadPosition(rpc, cg, analysis, wallet, { onProgress: (progress) => live && setState({ status: 'loading', progress }) })
      .then((position) => live && setState({ status: 'ready', position }))
      .catch((err: unknown) => live && setState({ status: 'error', message: positionError(err) }));
    return () => {
      live = false;
    };
  }, [analysis, wallet, attempt]);

  return state;
}
