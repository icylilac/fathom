/** /extension: what the browser extension does, where it runs, and how to install it. */
import { SITES } from '../../extension/src/sites.ts';
import { EXTENSION_ZIP } from './extensionUrl.ts';
import { usePageTitle } from './usePageTitle.ts';

export function ExtensionView() {
  usePageTitle('Browser extension');
  return (
    <main className="extension-page">
      <h1>Fathom in your browser</h1>
      <p className="lede">
        Open a Solana token on the sites you already trade on and a small Fathom chip in the corner says where its holders bought: the avg entry, how much of
        the supply is underwater, and the next breakeven wall. One click opens the full read here.
      </p>

      <section className="card">
        <h2>Install it</h2>
        <ol className="steps">
          <li>
            <a className="download" href={EXTENSION_ZIP} download>
              Download the extension
            </a>{' '}
            and unzip it.
          </li>
          <li>
            Open <code>chrome://extensions</code> (or <code>edge://extensions</code>) and turn on <b>Developer mode</b>.
          </li>
          <li>
            Click <b>Load unpacked</b> and pick the unzipped folder.
          </li>
          <li>Pin Fathom to the toolbar for the popup: this tab’s token, any mint, and a switch per site.</li>
        </ol>
        <p className="muted">Chrome and Edge. It isn’t in the Chrome Web Store yet, so it installs this way for now.</p>
      </section>

      <section className="card">
        <h2>Where the chip shows</h2>
        <ul className="site-list">
          {SITES.map((s) => (
            <li key={s.host}>
              {s.name} <span className="muted">{s.host}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>What it reads</h2>
        <p>
          The same quick read as the Underwater Board: the top holders, the top traders and the last few hundred trades, through Fathom’s own CoinGecko proxy.
          It holds no key, asks for no wallet and keeps a read for five minutes, so moving between tabs on one token costs nothing.
        </p>
      </section>
    </main>
  );
}
