/**
 * "Save this on Solana": writes the holders' avg entry as it stands into a memo, signed by the connected
 * wallet, and links the public page where anyone can check it later.
 */
import { useMemo, useState } from 'react';
import type { Analysis } from '../analysis/load.ts';
import { buildSnapshot } from '../snapshot/build.ts';
import { encodeSnapshot } from '../snapshot/payload.ts';
import { canSignAndSend } from '../wallet/standard.ts';
import { explorerTx, stepLabel, verifyPath } from './snapshotView.ts';
import type { PositionState } from './usePosition.ts';
import { useSnapshotWrite } from './useSnapshotWrite.ts';
import type { ChosenWallet } from '../wallet/chosen.ts';

export interface SnapshotPanelProps {
  analysis: Analysis;
  chosen: ChosenWallet | null;
  position: PositionState;
  /** The basis in force for the chosen wallet, the typed-in one included. */
  basisUsd: number | null;
}

export function SnapshotPanel({ analysis, chosen, position, basisUsd }: SnapshotPanelProps) {
  const { state, write, reset } = useSnapshotWrite();
  const [includeYou, setIncludeYou] = useState(false);
  const wallet = chosen?.via ?? null;
  const canSend = wallet !== null && canSignAndSend(wallet);
  const balance = position.status === 'ready' && position.position.wallet === chosen?.address ? position.position.balance : 0;
  const share = includeYou && canSend && balance > 0;
  const you = useMemo(() => (share ? { avgBuyUsd: basisUsd, balance } : null), [share, basisUsd, balance]);

  // The preview is rebuilt on change; the real one is stamped with the time it is written.
  const preview = useMemo(() => encodeSnapshot(buildSnapshot(analysis, { you })), [analysis, you]);
  const working = state.status === 'working';

  function save() {
    if (!wallet || !chosen) return;
    void write(wallet, chosen.address, buildSnapshot(analysis, { you }));
  }

  return (
    <section className="snapshot" id="snapshot" aria-labelledby="snapshot-title">
      <h3 id="snapshot-title">Save this on Solana</h3>
      <p className="note">
        Write today&apos;s holders&apos; avg entry and walls into a Solana memo, signed by your wallet. It gets a public page where anyone can check what Fathom
        showed and when, and how the price moved after. It moves no tokens and costs one network fee, about 0.000005 SOL.
      </p>

      <pre className="memo" aria-label={state.status === 'done' ? 'The memo that was written' : 'The memo that will be written'}>
        {state.status === 'done' ? state.written.memo : preview}
      </pre>

      {canSend && balance > 0 && state.status !== 'done' && (
        <label className="check">
          <input type="checkbox" checked={includeYou} onChange={(e) => setIncludeYou(e.target.checked)} disabled={working} />
          Include my position (average buy price and balance). It will be public.
        </label>
      )}

      {state.status === 'done' ? (
        <div className="snapshot-done" role="status">
          <strong>{state.written.confirmed ? 'Saved on Solana.' : 'Sent. The network has not confirmed it yet; the page will find it once it does.'}</strong>
          <div className="actions">
            <a className="button primary" href={verifyPath(state.written.signature)}>
              Open the verify page →
            </a>
            <button
              type="button"
              className="small"
              onClick={() => void navigator.clipboard?.writeText(new URL(verifyPath(state.written.signature), window.location.origin).href)}
            >
              Copy link
            </button>
            <a className="small-link" href={explorerTx(state.written.signature)} target="_blank" rel="noreferrer">
              Solana Explorer
            </a>
            <button type="button" className="small" onClick={reset}>
              Save another
            </button>
          </div>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="primary" disabled={!canSend || working} onClick={save}>
            {working ? stepLabel(state.step, wallet!.name) : 'Save snapshot'}
          </button>
          {!canSend && (
            <span className="muted">
              {chosen && !chosen.via
                ? 'A pasted address can’t sign. Connect a wallet above to save a snapshot.'
                : wallet
                  ? `${wallet.name} can’t send transactions from this page.`
                  : 'Connect a wallet above to save a snapshot.'}
            </span>
          )}
        </div>
      )}

      {state.status === 'error' && (
        <div className="error" role="alert">
          {state.message}
        </div>
      )}
    </section>
  );
}
