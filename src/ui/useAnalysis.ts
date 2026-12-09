/** Loads an analysis for a mint, with progress through the tape and readable errors. */
import { useEffect, useState } from 'react';
import { loadAnalysis, type Analysis, type Progress } from '../analysis/load.ts';
import { cg } from '../cg/client.ts';

export type AnalysisState =
  { status: 'loading'; progress: Progress | null } | { status: 'error'; message: string } | { status: 'ready'; analysis: Analysis; readAt: number };

export function errorMessage(err: unknown): string {
  const status = (err as { status?: number }).status;
  if (status === 404) return 'CoinGecko has no onchain data for this token yet.';
  if (status === 429) return 'Rate-limited by CoinGecko. Try again in a minute.';
  if (status !== undefined && status >= 500) return 'CoinGecko is having trouble right now. Try again shortly.';
  return 'Could not analyse this token. Try again.';
}

export function useAnalysis(mint: string, attempt = 0): AnalysisState {
  const [state, setState] = useState<AnalysisState>({ status: 'loading', progress: null });

  useEffect(() => {
    let live = true;
    setState({ status: 'loading', progress: null });
    loadAnalysis(cg, mint, { onProgress: (progress) => live && setState({ status: 'loading', progress }) })
      .then((analysis) => live && setState({ status: 'ready', analysis, readAt: Date.now() }))
      .catch((err: unknown) => live && setState({ status: 'error', message: errorMessage(err) }));
    return () => {
      live = false;
    };
  }, [mint, attempt]);

  return state;
}
