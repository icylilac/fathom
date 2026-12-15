/** The foot of every page: where the data comes from, the pages that aren't in the top bar, and the shortcuts. */
import { EXTENSION_PATH } from './extensionUrl.ts';
import { GLOSSARY_PATH } from './glossary.ts';

/** CoinGecko's attribution guide asks for a link back wherever its data is credited. */
export const COINGECKO_URL = 'https://www.coingecko.com/en/api';

/** The footer's credit line, with every "CoinGecko API" turned into a link to CoinGecko. */
export function withCoinGeckoLink(text: string) {
  return text.split('CoinGecko API').flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <a key={i} href={COINGECKO_URL} target="_blank" rel="noreferrer">
            CoinGecko API
          </a>,
          part,
        ],
  );
}

export function Footer({ children }: { children: string }) {
  return (
    <footer className="site-foot">
      <div className="foot-brand">
        <span className="brand-mark" aria-hidden="true" />
        <span>
          <strong>fathom</strong> · {withCoinGeckoLink(children)}
        </span>
      </div>
      <nav className="foot-links" aria-label="More">
        <a href={GLOSSARY_PATH}>Glossary</a>
        <a href={EXTENSION_PATH}>Browser extension</a>
        <a href="/verify">Verify a snapshot</a>
      </nav>
      <p className="foot-keys">
        Press <kbd>?</kbd> for keyboard shortcuts. Fathom only reads public data and never asks to move your tokens.
      </p>
    </footer>
  );
}
