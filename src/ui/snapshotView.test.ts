import { describe, expect, it } from 'vitest';
import { HttpError } from '../lib/retry.ts';
import { SnapshotFailed } from '../snapshot/write.ts';
import { explorerTx, isVerifyHome, parseSignature, readVerifyPath, stepLabel, verifyPath, writeError } from './snapshotView.ts';

const SIG = '49AA6SLEJBk9DUWBx8r7wFgmNAMtczR2niwE5LTjU88hTQtksBd9kdGaT43QP8jG5v5f7zGLi3LJaLpFBM22gdKP';

describe('stepLabel', () => {
  it('names the wallet when it is waiting on the user', () => {
    expect(stepLabel('signing', 'Phantom')).toBe('Approve the snapshot in Phantom…');
    expect(stepLabel('blockhash', 'Phantom')).toMatch(/Preparing/);
    expect(stepLabel('confirming', 'Phantom')).toMatch(/confirm/);
  });
});

describe('writeError', () => {
  it('treats a cancelled request as a choice, not a failure', () => {
    expect(writeError(new Error('User rejected the request.'), 'Phantom')).toBe('You cancelled the snapshot in Phantom. Nothing was written.');
    expect(writeError(Object.assign(new Error('x'), { code: 4001 }), 'Solflare')).toMatch(/cancelled/);
    expect(writeError(new Error('Transaction cancelled'), 'Backpack')).toMatch(/cancelled/);
  });

  it('explains a wallet with no SOL for the fee', () => {
    expect(writeError(new Error('Attempt to debit an account but found no record of a prior credit.'), 'Phantom')).toMatch(/needs a little SOL/);
  });

  it('passes on what the network said when it failed', () => {
    expect(writeError(new SnapshotFailed('The network rejected the snapshot: {}'), 'Phantom')).toMatch(/^The network rejected/);
  });

  it('covers rate limits, wallets that cannot send and anything else', () => {
    expect(writeError(new HttpError(429, 'x'), 'Phantom')).toMatch(/rate-limiting/);
    expect(writeError(new Error('Glow cannot send transactions on solana:mainnet'), 'Glow')).toMatch(/can't send/);
    expect(writeError('boom', 'Phantom')).toBe("The snapshot didn't go through: boom");
  });
});

describe('verify paths', () => {
  it('round-trips a signature through /verify/', () => {
    expect(readVerifyPath(verifyPath(SIG))).toBe(SIG);
    expect(readVerifyPath(`/verify/${SIG}/`)).toBe(SIG);
  });

  it('ignores other paths and junk signatures', () => {
    expect(readVerifyPath('/')).toBeNull();
    expect(readVerifyPath('/verify/')).toBeNull();
    expect(readVerifyPath('/verify/0OIl')).toBeNull();
    expect(readVerifyPath(`/verify/${SIG}/extra`)).toBeNull();
  });

  it('links the explorer', () => {
    expect(explorerTx(SIG)).toBe(`https://explorer.solana.com/tx/${SIG}`);
  });
});

describe('the verify home', () => {
  const SIG = '5'.repeat(30) + 'a'.repeat(58);
  it('is /verify with or without a slash', () => {
    expect(isVerifyHome('/verify')).toBe(true);
    expect(isVerifyHome('/verify/')).toBe(true);
    expect(isVerifyHome(`/verify/${SIG}`)).toBe(false);
  });

  it('takes a bare signature, an explorer link or a Fathom link', () => {
    expect(parseSignature(`  ${SIG} `)).toBe(SIG);
    expect(parseSignature(`https://explorer.solana.com/tx/${SIG}?cluster=mainnet`)).toBe(SIG);
    expect(parseSignature(`https://fathomsolana.xyz/verify/${SIG}`)).toBe(SIG);
    expect(parseSignature('not a signature')).toBeNull();
  });
});
