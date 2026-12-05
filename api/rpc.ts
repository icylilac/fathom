/**
 * Solana RPC proxy (Vercel Edge Function).
 *
 * The browser POSTs a single JSON-RPC request to `/api/rpc`. Only the read-only methods in
 * _rpcPolicy.ts are forwarded, rebuilt from the fields we expect, to SOLANA_RPC_URL (or public
 * mainnet). An RPC URL with a key in it stays on the server. The import has no ".ts" extension
 * because the Vercel Edge bundler cannot resolve one.
 */
import { forwardRpc } from './_rpcPolicy';

export const config = { runtime: 'edge' };

declare const process: { env: Record<string, string | undefined> };

export default function handler(req: Request): Promise<Response> {
  return forwardRpc(req, process.env);
}
