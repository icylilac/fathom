import { describe, expect, it } from 'vitest';
import { HttpError } from '../lib/retry.ts';
import { RpcError } from '../solana/rpc.ts';
import { positionError } from './usePosition.ts';

describe('positionError', () => {
  it('explains the failures a user can act on', () => {
    expect(positionError(new HttpError(429, 'x'))).toMatch(/rate-limiting/);
    expect(positionError(new HttpError(403, 'x'))).toMatch(/refused/);
    expect(positionError(new HttpError(502, 'x'))).toMatch(/trouble/);
    expect(positionError(new RpcError(-32602, 'Invalid param'))).toMatch(/Check the address/);
    expect(positionError(new TypeError('Failed to fetch'))).toMatch(/Could not load/);
  });
});
