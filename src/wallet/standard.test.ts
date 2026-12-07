import { describe, expect, it, vi } from 'vitest';
import { canSignAndSend, connectWallet, disconnectWallet, isSolanaWallet, signAndSend, watchWallets, type StandardWallet } from './standard.ts';

const ADDRESS = 'DHGaqE14JmUtGG7hgbupFeC5cVPTkjzztXH3GicNZcyB';

function wallet(name: string, over: Partial<StandardWallet> = {}): StandardWallet & { connect: ReturnType<typeof vi.fn> } {
  const connect = vi.fn(async () => ({ accounts: [{ address: ADDRESS }] }));
  return {
    name,
    icon: 'data:image/svg+xml;base64,',
    chains: ['solana:mainnet', 'solana:devnet'],
    features: { 'standard:connect': { version: '1.0.0', connect } },
    accounts: [],
    connect,
    ...over,
  };
}

/** A wallet that loads after the page: it announces itself with a register-wallet event. */
function announce(target: EventTarget, w: StandardWallet) {
  target.dispatchEvent(
    new CustomEvent('wallet-standard:register-wallet', { detail: ({ register }: { register: (w: StandardWallet) => void }) => register(w) }),
  );
}

describe('isSolanaWallet', () => {
  it('needs a Solana chain and a connect feature', () => {
    expect(isSolanaWallet(wallet('Phantom'))).toBe(true);
    expect(isSolanaWallet(wallet('EthOnly', { chains: ['eip155:1'] }))).toBe(false);
    expect(isSolanaWallet(wallet('NoConnect', { features: {} }))).toBe(false);
    expect(isSolanaWallet(null)).toBe(false);
  });
});

describe('watchWallets', () => {
  it('picks up wallets that were waiting for the page', () => {
    const target = new EventTarget();
    // A wallet that loaded first listens for app-ready and registers itself.
    target.addEventListener('wallet-standard:app-ready', (e) =>
      (e as CustomEvent<{ register: (w: StandardWallet) => void }>).detail.register(wallet('Solflare')),
    );
    const seen: string[][] = [];
    watchWallets(target, (ws) => seen.push(ws.map((w) => w.name)));
    expect(seen).toEqual([['Solflare']]);
  });

  it('picks up wallets that load later, once each, Solana only', () => {
    const target = new EventTarget();
    const seen: string[][] = [];
    const stop = watchWallets(target, (ws) => seen.push(ws.map((w) => w.name)));
    announce(target, wallet('Phantom'));
    announce(target, wallet('Phantom'));
    announce(target, wallet('MetaMask', { chains: ['eip155:1'] }));
    announce(target, wallet('Backpack'));
    expect(seen).toEqual([['Phantom'], ['Phantom', 'Backpack']]);
    stop();
    announce(target, wallet('Glow'));
    expect(seen).toHaveLength(2);
  });

  it('survives a wallet whose callback throws', () => {
    const target = new EventTarget();
    watchWallets(target, () => {});
    expect(() =>
      target.dispatchEvent(
        new CustomEvent('wallet-standard:register-wallet', {
          detail: () => {
            throw new Error('broken extension');
          },
        }),
      ),
    ).not.toThrow();
  });
});

describe('connectWallet', () => {
  it('returns the first address the wallet shares', async () => {
    const w = wallet('Phantom');
    await expect(connectWallet(w)).resolves.toBe(ADDRESS);
    expect(w.connect).toHaveBeenCalledOnce();
  });

  it('returns null when the wallet shares no account', async () => {
    const w = wallet('Empty');
    w.connect.mockResolvedValueOnce({ accounts: [] });
    await expect(connectWallet(w)).resolves.toBeNull();
  });

  it('passes on a rejection, as when the user closes the prompt', async () => {
    const w = wallet('Phantom');
    w.connect.mockRejectedValueOnce(new Error('User rejected the request.'));
    await expect(connectWallet(w)).rejects.toThrow(/rejected/);
  });
});

describe('disconnectWallet', () => {
  it('calls disconnect when there is one and is a no-op otherwise', async () => {
    const disconnect = vi.fn(async () => {});
    await disconnectWallet(wallet('Phantom', { features: { 'standard:connect': { connect: vi.fn() }, 'standard:disconnect': { disconnect } } }));
    expect(disconnect).toHaveBeenCalledOnce();
    await expect(disconnectWallet(wallet('Bare'))).resolves.toBeUndefined();
  });
});

describe('signAndSend', () => {
  const sig = new Uint8Array(64).fill(7);
  const account = { address: ADDRESS, publicKey: new Uint8Array(32), chains: ['solana:mainnet'] };
  const sender = (signAndSendTransaction = vi.fn(async () => [{ signature: sig }])) =>
    wallet('Phantom', {
      accounts: [account],
      features: { 'standard:connect': { connect: vi.fn() }, 'solana:signAndSendTransaction': { version: '1.0.0', signAndSendTransaction } },
    });

  it('knows which wallets can send on mainnet', () => {
    expect(canSignAndSend(sender())).toBe(true);
    expect(canSignAndSend(wallet('ConnectOnly'))).toBe(false);
    expect(canSignAndSend(sender(), 'solana:testnet')).toBe(false);
  });

  it("passes the wallet's own account object, the chain and the bytes", async () => {
    const fn = vi.fn(async () => [{ signature: sig }]);
    const tx = new Uint8Array([1, 2, 3]);
    await expect(signAndSend(sender(fn), ADDRESS, tx)).resolves.toBe(sig);
    expect(fn).toHaveBeenCalledWith({ account, chain: 'solana:mainnet', transaction: tx, options: { commitment: 'confirmed' } });
  });

  it('refuses when the wallet cannot send or lost the account', async () => {
    await expect(signAndSend(wallet('ConnectOnly'), ADDRESS, new Uint8Array())).rejects.toThrow(/cannot send/);
    await expect(signAndSend(sender(), 'So11111111111111111111111111111111111111112', new Uint8Array())).rejects.toThrow(/no longer connected/);
  });

  it('refuses a missing or malformed signature', async () => {
    await expect(signAndSend(sender(vi.fn(async () => [])), ADDRESS, new Uint8Array())).rejects.toThrow(/did not return/);
    await expect(signAndSend(sender(vi.fn(async () => [{ signature: new Uint8Array(10) }])), ADDRESS, new Uint8Array())).rejects.toThrow(/did not return/);
  });

  it('passes on a rejection from the user', async () => {
    const no = vi.fn(async () => {
      throw new Error('User rejected the request.');
    });
    await expect(signAndSend(sender(no), ADDRESS, new Uint8Array())).rejects.toThrow(/rejected/);
  });
});
