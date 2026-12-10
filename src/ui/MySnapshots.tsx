/**
 * "Your snapshots of this token" on the verify page: the chosen wallet's other Fathom snapshots of
 * the same token, from its last 100 transactions. Without a chosen wallet, the signer's.
 */
import { useEffect, useState } from 'react';
import { mySnapshots, type MySnapshot } from '../snapshot/mine.ts';
import { shortAddress } from '../solana/address.ts';
import { rpc } from '../solana/rpc.ts';
import { useChosenWallet } from '../wallet/chosen.ts';
import { pct, shortDate, usd } from './format.ts';

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; list: MySnapshot[] };

export function MySnapshots({ mint, signer, current }: { mint: string; signer: string; current: string }) {
  const [chosen] = useChosenWallet();
  const wallet = chosen?.address ?? signer;
  const yours = chosen?.address !== undefined;
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    setState({ status: 'loading' });
    mySnapshots(rpc, wallet, mint)
      .then((list) => live && setState({ status: 'ready', list }))
      .catch(() => live && setState({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [wallet, mint]);

  const list = state.status === 'ready' ? state.list : [];
  return (
    <div className="table-card">
      <h3>{yours ? 'Your snapshots of this token' : `Snapshots of this token by ${shortAddress(signer)}`}</h3>
      {state.status === 'loading' && <span className="sk sk-line" aria-label="Reading recent transactions" />}
      {state.status === 'error' && <p className="note">Couldn&apos;t read this wallet&apos;s recent transactions from Solana just now.</p>}
      {state.status === 'ready' && list.length === 0 && (
        <p className="note">
          None in {yours ? 'your' : 'its'} last 100 transactions. Save one from the token view to start a record.
        </p>
      )}
      {list.length > 0 && (
        <table className="walls-table">
          <thead>
            <tr>
              <th scope="col">Taken</th>
              <th scope="col">Price</th>
              <th scope="col">Avg entry</th>
              <th scope="col">Underwater</th>
              <th scope="col">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.signature} className={s.signature === current ? 'best' : undefined}>
                <td>{shortDate(s.snapshot.takenAt * 1000)}</td>
                <td>{usd(s.snapshot.priceUsd)}</td>
                <td>{usd(s.snapshot.waterlineUsd)}</td>
                <td>{pct(s.snapshot.underwaterPct)}</td>
                <td>{s.signature === current ? <span className="muted">This one</span> : <a href={`/verify/${s.signature}`}>Open</a>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
