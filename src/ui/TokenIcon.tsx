import { useState } from 'react';

/** A token's logo, or its first letter on a tinted disc when CoinGecko has none. */
export function TokenIcon({ image, symbol, size = 28 }: { image: string | null; symbol: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (image && !broken) {
    return <img className="token-icon" src={image} alt="" width={size} height={size} loading="lazy" onError={() => setBroken(true)} />;
  }
  return (
    <span className="token-icon token-icon-blank" style={{ width: size, height: size }} aria-hidden="true">
      {(symbol || '?').slice(0, 1).toUpperCase()}
    </span>
  );
}
