/**
 * What the Solana RPC proxy will forward. Fathom only reads: a wallet's token accounts for one
 * mint, the signatures on those accounts, and the transactions behind them; and, for snapshots,
 * a recent blockhash and the status of the signatures it is waiting on. The wallet sends the
 * snapshot itself, so the proxy never sends anything. Every other method (sending transactions,
 * simulating, heavy scans like getProgramAccounts) is refused, so the RPC key behind the proxy
 * can't be borrowed for anything else.
 *
 * Requests are rebuilt from the fields we expect rather than passed through, so unknown options
 * never reach the upstream node. Files starting with "_" are not deployed as routes by Vercel.
 */

/** Largest request body accepted. A real Fathom request is under 400 bytes. */
export const MAX_BODY_BYTES = 2048;
/** Most signatures one getSignaturesForAddress call may ask for. */
export const MAX_SIGNATURES = 100;
/** Most signatures one getSignatureStatuses call may ask about. A snapshot waits on one. */
export const MAX_STATUSES = 4;
/** Public mainnet RPC, used when SOLANA_RPC_URL is not set. Rate-limited, but needs no key. */
export const DEFAULT_RPC_URL = 'https://api.mainnet-beta.solana.com';

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;
const COMMITMENTS = new Set(['confirmed', 'finalized']);
/** The two SPL token programs: a wallet's whole portfolio is its accounts under either. */
export const TOKEN_PROGRAMS = new Set(['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE9mEVN6sVqWhB']);

type Json = Record<string, unknown>;
export type Checked = { ok: true; body: string; method: string } | { ok: false; status: number; message: string };

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const isAddress = (v: unknown): v is string => typeof v === 'string' && ADDRESS.test(v);
const isSignature = (v: unknown): v is string => typeof v === 'string' && SIGNATURE.test(v);

function commitment(opts: Json): string | undefined {
  const c = opts.commitment;
  return typeof c === 'string' && COMMITMENTS.has(c) ? c : undefined;
}

/** Each allowed method rebuilds its params from what it recognises, or returns an error message. */
const METHODS: Record<string, (params: unknown[]) => unknown[] | string> = {
  getTokenAccountsByOwner([owner, filter, opts = {}]) {
    if (!isAddress(owner)) return 'owner must be an address';
    if (!isObject(opts)) return 'bad options';
    if (isObject(filter) && isAddress(filter.mint)) return [owner, { mint: filter.mint }, { encoding: 'jsonParsed', commitment: commitment(opts) }];
    // The portfolio lists every token a wallet holds, one token program at a time.
    if (isObject(filter) && typeof filter.programId === 'string' && TOKEN_PROGRAMS.has(filter.programId))
      return [owner, { programId: filter.programId }, { encoding: 'jsonParsed', commitment: commitment(opts) }];
    return 'only a { mint } or token-program { programId } filter is allowed';
  },
  getSignaturesForAddress([address, opts = {}]) {
    if (!isAddress(address)) return 'address must be an address';
    if (!isObject(opts)) return 'bad options';
    const limit = opts.limit ?? MAX_SIGNATURES;
    if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > MAX_SIGNATURES) return `limit must be 1 to ${MAX_SIGNATURES}`;
    if (opts.before !== undefined && !isSignature(opts.before)) return 'before must be a signature';
    if (opts.until !== undefined && !isSignature(opts.until)) return 'until must be a signature';
    return [address, { limit, before: opts.before, until: opts.until, commitment: commitment(opts) }];
  },
  getTransaction([signature, opts = {}]) {
    if (!isSignature(signature)) return 'signature must be a transaction signature';
    if (!isObject(opts)) return 'bad options';
    const version = opts.maxSupportedTransactionVersion ?? 1;
    if (version !== 0 && version !== 1) return 'maxSupportedTransactionVersion must be 0 or 1';
    return [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: version, commitment: commitment(opts) }];
  },
  getLatestBlockhash([opts = {}]) {
    if (!isObject(opts)) return 'bad options';
    return [{ commitment: commitment(opts) }];
  },
  getSignatureStatuses([signatures, opts = {}]) {
    if (!Array.isArray(signatures) || signatures.length < 1 || signatures.length > MAX_STATUSES) return `signatures must be a list of 1 to ${MAX_STATUSES}`;
    if (!signatures.every(isSignature)) return 'signatures must be transaction signatures';
    if (!isObject(opts)) return 'bad options';
    return [signatures, { searchTransactionHistory: opts.searchTransactionHistory === true }];
  },
};

export const ALLOWED_METHODS = Object.keys(METHODS);

/** Checks a JSON-RPC request body and returns the body to forward, or why it was refused. */
export function checkRpcBody(raw: string): Checked {
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return { ok: false, status: 413, message: 'Request too large' };
  let req: unknown;
  try {
    req = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, message: 'Body must be JSON' };
  }
  if (Array.isArray(req)) return { ok: false, status: 400, message: 'Batch requests are not allowed' };
  if (!isObject(req) || req.jsonrpc !== '2.0' || typeof req.method !== 'string') return { ok: false, status: 400, message: 'Not a JSON-RPC 2.0 request' };
  const rebuild = Object.hasOwn(METHODS, req.method) ? METHODS[req.method] : undefined;
  if (!rebuild) return { ok: false, status: 403, message: `Method ${req.method.slice(0, 40)} is not allowed` };
  if (!Array.isArray(req.params)) return { ok: false, status: 400, message: 'params must be an array' };
  const params = rebuild(req.params);
  if (typeof params === 'string') return { ok: false, status: 400, message: `${req.method}: ${params}` };
  const id = typeof req.id === 'number' || typeof req.id === 'string' ? req.id : 1;
  return { ok: true, method: req.method, body: JSON.stringify({ jsonrpc: '2.0', id, method: req.method, params }) };
}

/** The upstream node: SOLANA_RPC_URL if set (e.g. a Helius or Triton URL with its key), else public mainnet. */
export function rpcUrl(env: Record<string, string | undefined>): string {
  const url = env.SOLANA_RPC_URL?.trim();
  return url && /^https:\/\//.test(url) ? url : DEFAULT_RPC_URL;
}

const text = (status: number, body: string, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'content-type': 'text/plain', 'cache-control': 'no-store', ...headers } });

/**
 * Checks one request and forwards it. Shared by the edge function and the Vite dev server, and
 * kept in this file so neither has to import a sibling without its extension.
 */
export async function forwardRpc(req: Request, env: Record<string, string | undefined>, doFetch: typeof fetch = fetch): Promise<Response> {
  if (req.method !== 'POST') return text(405, 'Method not allowed', { allow: 'POST' });
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > MAX_BODY_BYTES) return text(413, 'Request too large');

  const checked = checkRpcBody(await req.text());
  if (!checked.ok) return text(checked.status, checked.message);

  const upstream = await doFetch(rpcUrl(env), { method: 'POST', headers: { 'content-type': 'application/json' }, body: checked.body });
  const headers: Record<string, string> = { 'content-type': upstream.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' };
  const retryAfter = upstream.headers.get('retry-after');
  if (retryAfter) headers['retry-after'] = retryAfter;
  return new Response(upstream.body, { status: upstream.status, headers });
}
