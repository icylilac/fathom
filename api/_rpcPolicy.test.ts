import { describe, expect, it } from 'vitest';
import { checkRpcBody, DEFAULT_RPC_URL, MAX_BODY_BYTES, MAX_STATUSES, rpcUrl } from './_rpcPolicy.ts';

const OWNER = 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB';
const MINT = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const SIG = '49AA6SLEJBk9DUWBx8r7wFgmNAMtczR2niwE5LTjU88hTQtksBd9kdGaT43QP8jG5v5f7zGLi3LJaLpFBM22gdKP';

const req = (method: string, params: unknown, extra: Record<string, unknown> = {}) => JSON.stringify({ jsonrpc: '2.0', id: 7, method, params, ...extra });

function forwarded(raw: string) {
  const r = checkRpcBody(raw);
  if (!r.ok) throw new Error(r.message);
  return JSON.parse(r.body) as { id: unknown; method: string; params: unknown[] };
}

describe('checkRpcBody', () => {
  it('forwards the three read-only calls Fathom makes', () => {
    expect(forwarded(req('getTokenAccountsByOwner', [OWNER, { mint: MINT }, { encoding: 'jsonParsed' }])).params).toEqual([
      OWNER,
      { mint: MINT },
      { encoding: 'jsonParsed' },
    ]);
    expect(forwarded(req('getSignaturesForAddress', [OWNER, { limit: 50, before: SIG }])).params).toEqual([OWNER, { limit: 50, before: SIG }]);
    expect(forwarded(req('getTransaction', [SIG, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }])).params).toEqual([
      SIG,
      { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
    ]);
  });

  it("lists a wallet's accounts under either token program, for the portfolio", () => {
    for (const programId of ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PE9mEVN6sVqWhB']) {
      expect(forwarded(req('getTokenAccountsByOwner', [OWNER, { programId }, { encoding: 'base64' }])).params).toEqual([
        OWNER,
        { programId },
        { encoding: 'jsonParsed' },
      ]);
    }
  });

  it('forwards the two calls a snapshot needs: a blockhash and signature statuses', () => {
    expect(forwarded(req('getLatestBlockhash', [{ commitment: 'confirmed' }])).params).toEqual([{ commitment: 'confirmed' }]);
    expect(forwarded(req('getLatestBlockhash', [])).params).toEqual([{}]);
    expect(forwarded(req('getSignatureStatuses', [[SIG], { searchTransactionHistory: true }])).params).toEqual([[SIG], { searchTransactionHistory: true }]);
    expect(forwarded(req('getSignatureStatuses', [[SIG]])).params).toEqual([[SIG], { searchTransactionHistory: false }]);
  });

  it('drops blockhash options it does not know', () => {
    expect(forwarded(req('getLatestBlockhash', [{ commitment: 'processed', minContextSlot: 5 }])).params).toEqual([{}]);
  });

  it('refuses status checks on anything but a short list of signatures', () => {
    for (const params of [[], [SIG], [[]], [['nope']], [Array(MAX_STATUSES + 1).fill(SIG)], [[SIG], 'x']]) {
      const r = checkRpcBody(req('getSignatureStatuses', params));
      expect(r.ok, JSON.stringify(params)).toBe(false);
      expect(r.ok ? 0 : r.status).toBe(400);
    }
  });

  it('keeps the request id and fills in safe defaults', () => {
    const f = forwarded(req('getTransaction', [SIG]));
    expect(f.id).toBe(7);
    expect(f.params[1]).toEqual({ encoding: 'jsonParsed', maxSupportedTransactionVersion: 1 });
  });

  it('drops options it does not know and forces jsonParsed', () => {
    const f = forwarded(
      req('getTokenAccountsByOwner', [OWNER, { mint: MINT }, { encoding: 'base64', dataSlice: { offset: 0, length: 10 }, commitment: 'processed' }]),
    );
    expect(f.params[2]).toEqual({ encoding: 'jsonParsed' });
    expect(forwarded(req('getSignaturesForAddress', [OWNER, { limit: 5, commitment: 'finalized' }])).params[1]).toEqual({ limit: 5, commitment: 'finalized' });
  });

  it('refuses methods that write, simulate or scan', () => {
    for (const m of [
      'sendTransaction',
      'simulateTransaction',
      'getProgramAccounts',
      'requestAirdrop',
      'getSignaturesForAddresss',
      'constructor',
      '__proto__',
    ]) {
      const r = checkRpcBody(req(m, []));
      expect(r.ok, m).toBe(false);
      expect(r.ok ? 0 : r.status, m).toBe(403);
    }
  });

  it('refuses batches, bad JSON and oversized bodies', () => {
    expect(checkRpcBody(JSON.stringify([JSON.parse(req('getTransaction', [SIG]))]))).toMatchObject({ ok: false, status: 400 });
    expect(checkRpcBody('{nope')).toMatchObject({ ok: false, status: 400 });
    expect(checkRpcBody(JSON.stringify({ method: 'getTransaction', params: [SIG] }))).toMatchObject({ ok: false, status: 400 });
    expect(checkRpcBody(req('getTransaction', [SIG], { pad: 'x'.repeat(MAX_BODY_BYTES) }))).toMatchObject({ ok: false, status: 413 });
  });

  it('checks every parameter', () => {
    for (const raw of [
      req('getTokenAccountsByOwner', [OWNER, { programId: MINT }]),
      req('getTokenAccountsByOwner', [OWNER, {}]),
      req('getTokenAccountsByOwner', ['not an address', { mint: MINT }]),
      req('getSignaturesForAddress', [OWNER, { limit: 1000 }]),
      req('getSignaturesForAddress', [OWNER, { limit: 0 }]),
      req('getSignaturesForAddress', [OWNER, { before: 'short' }]),
      req('getTransaction', [OWNER]),
      req('getTransaction', [SIG, { maxSupportedTransactionVersion: 5 }]),
      req('getTransaction', { 0: SIG }),
    ]) {
      expect(checkRpcBody(raw), raw).toMatchObject({ ok: false, status: 400 });
    }
  });
});

describe('rpcUrl', () => {
  it('uses SOLANA_RPC_URL when it is an https URL, else public mainnet', () => {
    expect(rpcUrl({ SOLANA_RPC_URL: 'https://mainnet.helius-rpc.com/?api-key=k' })).toBe('https://mainnet.helius-rpc.com/?api-key=k');
    expect(rpcUrl({})).toBe(DEFAULT_RPC_URL);
    expect(rpcUrl({ SOLANA_RPC_URL: '  ' })).toBe(DEFAULT_RPC_URL);
    expect(rpcUrl({ SOLANA_RPC_URL: 'http://insecure.example' })).toBe(DEFAULT_RPC_URL);
  });
});
