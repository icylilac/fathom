/** What the page chip and the popup ask the worker, and what it answers. */
import type { Readout } from './readout.ts';
import type { Target } from './target.ts';

export interface ReadRequest {
  type: 'fathom:read';
  target: Target;
}

export type ReadResponse =
  | { ok: true; readout: Readout }
  /** `status` is CoinGecko's HTTP status when there was one: 404 means it doesn't know the token. */
  | { ok: false; error: string; status: number | null };

export function isReadRequest(m: unknown): m is ReadRequest {
  if (typeof m !== 'object' || m === null) return false;
  const r = m as Partial<ReadRequest>;
  return r.type === 'fathom:read' && typeof r.target?.address === 'string' && (r.target.kind === 'mint' || r.target.kind === 'pool');
}

/** Words for a failed read, for the chip and the popup. */
export function failureText(status: number | null): string {
  if (status === 404) return 'CoinGecko has no onchain data for this token yet';
  if (status === 429) return 'Busy right now: try again in a minute';
  return 'Couldn’t read this token: try again';
}
