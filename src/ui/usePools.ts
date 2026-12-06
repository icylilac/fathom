/** Loads the token's pools for the cheapest-exit panel, on its own so a failure here never blocks the waterline. */
import { useEffect, useState } from 'react';
import { loadPools } from '../analysis/pools.ts';
import { cg } from '../cg/client.ts';
import type { Pool } from '../cg/types.ts';
import { errorMessage } from './useAnalysis.ts';

export type PoolsState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; pools: Pool[] };

export function poolsError(err: unknown): string {
  return errorMessage(err).replace('Could not analyse this token', 'Could not load the pools for this token');
}

export function usePools(mint: string, attempt = 0): PoolsState {
  const [state, setState] = useState<PoolsState>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    loadPools(cg, mint)
      .then((pools) => live && setState({ status: 'ready', pools }))
      .catch((err: unknown) => live && setState({ status: 'error', message: poolsError(err) }));
    return () => {
      live = false;
    };
  }, [mint, attempt]);

  return state;
}
