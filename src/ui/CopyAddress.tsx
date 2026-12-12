/** A token or wallet address, shortened, that copies the whole address on click and says so. */
import { useEffect, useState } from 'react';
import { shortMint } from '../search/options.ts';

export function CopyAddress({ address, label = 'address' }: { address: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      className="copy-address num"
      title={`Copy the ${label}: ${address}`}
      onClick={() => {
        void navigator.clipboard?.writeText(address).then(
          () => setCopied(true),
          () => undefined,
        );
      }}
    >
      {shortMint(address)}
      <span aria-live="polite">{copied ? ' · copied' : ' ⧉'}</span>
    </button>
  );
}
