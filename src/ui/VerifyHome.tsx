/** /verify on its own: paste a snapshot's signature, or a link to it, and open its public page. */
import { useState, type FormEvent } from 'react';
import { parseSignature, verifyPath } from './snapshotView.ts';
import { usePageTitle } from './usePageTitle.ts';

export function VerifyHome() {
  usePageTitle('Verify a snapshot');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const sig = parseSignature(draft);
    setError(sig === null);
    if (sig) window.location.assign(verifyPath(sig));
  }

  return (
    <section className="verify-empty">
      <div className="verify-head">
        <div className="eyebrow">Verify</div>
        <h1>Check a snapshot</h1>
        <p className="note">
          Every snapshot saved from Fathom is a Solana memo signed by the wallet that saved it. Paste its transaction signature, or an explorer link to it, to
          see what it recorded, what can be checked about it, and what the price did after.
        </p>
      </div>
      <form className="search" onSubmit={submit}>
        <label htmlFor="signature" className="sr-only">
          Transaction signature
        </label>
        <input
          id="signature"
          className="num"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Paste a transaction signature or link"
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="primary">
          Verify
        </button>
      </form>
      {error && (
        <div className="error" role="alert">
          That does not look like a Solana transaction signature.
        </div>
      )}
    </section>
  );
}
