/** Runs one snapshot write at a time and reports its step, result or a readable error. */
import { useCallback, useRef, useState } from 'react';
import type { Snapshot } from '../snapshot/payload.ts';
import { writeSnapshot, type WriteStep, type Written } from '../snapshot/write.ts';
import { rpc } from '../solana/rpc.ts';
import { signAndSend, type StandardWallet } from '../wallet/standard.ts';
import { writeError } from './snapshotView.ts';

export type WriteState =
  | { status: 'idle' }
  | { status: 'working'; step: WriteStep }
  | { status: 'done'; written: Written }
  | { status: 'error'; message: string };

export function useSnapshotWrite() {
  const [state, setState] = useState<WriteState>({ status: 'idle' });
  const busy = useRef(false);

  const write = useCallback(async (wallet: StandardWallet, address: string, snapshot: Snapshot) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const written = await writeSnapshot(rpc, address, snapshot, (tx) => signAndSend(wallet, address, tx), {
        onStep: (step) => setState({ status: 'working', step }),
      });
      setState({ status: 'done', written });
    } catch (err) {
      setState({ status: 'error', message: writeError(err, wallet.name) });
    } finally {
      busy.current = false;
    }
  }, []);

  const reset = useCallback(() => setState({ status: 'idle' }), []);
  return { state, write, reset };
}
