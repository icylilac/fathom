/**
 * Fixtures are real mainnet answers recorded through the public RPC, with log messages and
 * instructions removed (the parser never reads them) to keep them small.
 */
import { describe, expect, it } from 'vitest';
import signatures from './__fixtures__/signatures.json';
import tokenAccounts from './__fixtures__/token_accounts.json';
import transferIn from './__fixtures__/tx_transfer_in.json';
import usdcBuy from './__fixtures__/tx_usdc_buy.json';
import wsolBuy from './__fixtures__/tx_wsol_buy.json';
import { parseSignatures, parseTokenAccounts, parseTxChange, WSOL_MINT } from './parse.ts';

const USELESS = 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk';
const HOLDER = 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB';
const SWAPPER = '5g1mPDQMYUc7ic4DwaSGHkvgdykbFZsjiswR8eKfdn8E';

describe('parseTokenAccounts', () => {
  it('reads the account, mint, owner and whole-token balance', () => {
    expect(parseTokenAccounts(tokenAccounts.result)).toEqual([
      { address: 'CuEHX7nAqUgZMpV3Jgom1k6U1jKBmckZRg8pmrdxw57', mint: USELESS, owner: HOLDER, amount: 5026545.52167, decimals: 6 },
    ]);
  });

  it('returns nothing for an empty or odd answer', () => {
    expect(parseTokenAccounts({ value: [] })).toEqual([]);
    expect(parseTokenAccounts(null)).toEqual([]);
    expect(parseTokenAccounts({ value: [{ pubkey: 'x', account: {} }] })).toEqual([]);
  });
});

describe('parseSignatures', () => {
  it('reads signature, slot, time and failure', () => {
    const list = parseSignatures(signatures.result);
    expect(list).toHaveLength(5);
    expect(list[0]).toEqual({
      signature: 'P9mEyeTczKmkwRBH4QbJ4wuRu4vUCj7ba4HKBXJtunppzKy5G4iiYFMeMczhB2mKmoCeteqM9wUYDy7TU6MNtsd',
      slot: 476921017,
      blockTime: 1796290172,
      failed: false,
    });
    expect(parseSignatures([{ signature: 's', slot: 1, blockTime: null, err: { InstructionError: [0, 'Custom'] } }])[0]).toMatchObject({
      blockTime: null,
      failed: true,
    });
  });
});

describe('parseTxChange', () => {
  it('reads a USDC buy paid by a relayer', () => {
    const c = parseTxChange(usdcBuy.result, HOLDER, USELESS)!;
    expect(c.signature).toBe('49AA6SLEJBk9DUWBx8r7wFgmNAMtczR2niwE5LTjU88hTQtksBd9kdGaT43QP8jG5v5f7zGLi3LJaLpFBM22gdKP');
    expect(c.time).toBe(1795954209 * 1000);
    expect(c.tokenBefore).toBeCloseTo(4923938.497406, 6);
    expect(c.tokenAfter).toBeCloseTo(5026521.742256, 6);
    expect(c.usd).toBeCloseTo(-7000, 6);
    // Someone else paid the fee; the wallet's SOL didn't move.
    expect(c.sol).toBe(0);
    expect(c.failed).toBe(false);
  });

  it('reads a wrapped-SOL buy and leaves out the fee', () => {
    const c = parseTxChange(wsolBuy.result, SWAPPER, USELESS)!;
    expect(c.tokenAfter - c.tokenBefore).toBeCloseTo(4522.958308, 6);
    // 5.3177 wSOL spent plus a small tip in native SOL; the 10,200-lamport fee is added back.
    expect(c.sol).toBeCloseTo(-5.317658 - 0.000202785, 6);
    expect(c.usd).toBe(0);
  });

  it('reads an incoming transfer where the wallet is not even an account key', () => {
    const c = parseTxChange(transferIn.result, HOLDER, USELESS)!;
    expect(c.tokenAfter - c.tokenBefore).toBeCloseTo(1.236523, 6);
    expect(c.sol).toBe(0);
    expect(c.usd).toBe(0);
  });

  it('ignores the rent of a token account opened for the buy', () => {
    const tx = {
      slot: 9,
      blockTime: 100,
      transaction: { signatures: ['sig'], message: { accountKeys: [{ pubkey: 'W' }, { pubkey: 'ATA' }, { pubkey: 'POOL' }] } },
      meta: {
        err: null,
        fee: 5000,
        // Wallet pays 1 SOL for the swap, 0.00203928 SOL rent for the new token account and the fee.
        preBalances: [10 * 1e9, 0, 0],
        postBalances: [10 * 1e9 - 1e9 - 2039280 - 5000, 2039280, 0],
        preTokenBalances: [],
        postTokenBalances: [{ accountIndex: 1, mint: 'M', owner: 'W', uiTokenAmount: { amount: '500000', decimals: 3 } }],
      },
    };
    const c = parseTxChange(tx, 'W', 'M')!;
    expect(c.tokenBefore).toBe(0);
    expect(c.tokenAfter).toBe(500);
    expect(c.sol).toBeCloseTo(-1, 9);
  });

  it('nets a wrapped-SOL account opened and closed around a native SOL sell', () => {
    const tx = {
      slot: 9,
      blockTime: 100,
      transaction: { signatures: ['sig'], message: { accountKeys: ['W', 'TOKEN_ATA', 'WSOL_ATA'] } },
      meta: {
        err: null,
        fee: 5000,
        // The wSOL account existed with 0.5 SOL before and is closed back into the wallet.
        preBalances: [1e9, 2039280, 2039280 + 0.5e9],
        postBalances: [1e9 - 5000 + 2039280 + 0.5e9 + 2e9, 2039280, 0],
        preTokenBalances: [
          { accountIndex: 1, mint: 'M', owner: 'W', uiTokenAmount: { amount: '1000', decimals: 0 } },
          { accountIndex: 2, mint: WSOL_MINT, owner: 'W', uiTokenAmount: { amount: '500000000', decimals: 9 } },
        ],
        postTokenBalances: [{ accountIndex: 1, mint: 'M', owner: 'W', uiTokenAmount: { amount: '0', decimals: 0 } }],
      },
    };
    const c = parseTxChange(tx, 'W', 'M')!;
    expect(c.tokenAfter - c.tokenBefore).toBe(-1000);
    // Received 2 SOL for the tokens; the wrapped 0.5 SOL just came home.
    expect(c.sol).toBeCloseTo(2, 9);
  });

  it('flags failed transactions and returns null for a missing one', () => {
    const failed = { ...usdcBuy.result, meta: { ...usdcBuy.result.meta, err: { InstructionError: [3, { Custom: 6001 }] } } };
    expect(parseTxChange(failed, HOLDER, USELESS)!.failed).toBe(true);
    expect(parseTxChange(null, HOLDER, USELESS)).toBeNull();
  });
});
