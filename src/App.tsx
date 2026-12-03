import { useEffect, useState, type FormEvent } from 'react';
import { cg } from './cg/client.ts';
import { holderCoverage, MINT_RE, type HolderCoverage } from './cg/coverage.ts';
import { parseInfo, parseTopHolders, parseToken } from './cg/parse.ts';
import type { TokenInfo, TokenMarket } from './cg/types.ts';

const PRESETS = [
  { label: 'USELESS', mint: 'Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk' },
  { label: 'BONK', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
];

interface Check {
  token: TokenMarket;
  info: TokenInfo;
  coverage: HolderCoverage;
}

const usd = (n: number | null) => (n === null ? 'n/a' : n >= 1 ? `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : `$${n.toPrecision(3)}`);

/** `?mint=<address>` opens the app with that token checked, so a check can be linked. */
function initialMint(): string | null {
  const m = new URLSearchParams(window.location.search).get('mint');
  return m && MINT_RE.test(m) ? m : null;
}

export function App() {
  const [mint, setMint] = useState(() => initialMint() ?? PRESETS[0]!.mint);
  const [check, setCheck] = useState<Check | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(target: string) {
    const m = target.trim();
    if (!MINT_RE.test(m)) {
      setError('That does not look like a Solana token address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const base = `onchain/networks/solana/tokens/${m}`;
      const [token, info, holders] = await Promise.all([
        cg.get(base),
        cg.get(`${base}/info`),
        cg.get(`${base}/top_holders`, { holders: 40, include_pnl_details: true }),
      ]);
      setCheck({ token: parseToken(token), info: parseInfo(info), coverage: holderCoverage(parseTopHolders(holders)) });
    } catch (err) {
      const status = (err as { status?: number }).status;
      setError(
        status === 404
          ? 'CoinGecko has no onchain data for this token yet.'
          : status === 429
            ? 'Rate-limited by CoinGecko. Try again in a minute.'
            : 'Could not load this token. Try again.',
      );
      setCheck(null);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const m = initialMint();
    if (m) void run(m);
    // Runs once on load for a linked token.
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(mint);
  }

  const c = check?.coverage;
  return (
    <div className="wrap">
      <header className="top">
        <span className="brand">fathom</span>
      </header>

      <section className="hero">
        <h1>Know where you stand on any Solana token.</h1>
        <p>Who is in profit, where holders bought, and the cheapest way out. Day 1 build: this checks how much cost-basis data CoinGecko has for a token.</p>
      </section>

      <form className="search" onSubmit={onSubmit}>
        <label htmlFor="mint" style={{ position: 'absolute', left: -9999 }}>
          Token address
        </label>
        <input id="mint" value={mint} onChange={(e) => setMint(e.target.value)} placeholder="Paste a Solana token address" spellCheck={false} />
        <button type="submit" disabled={busy}>
          {busy ? 'Checking…' : 'Check data'}
        </button>
      </form>
      <div className="presets">
        Try
        {PRESETS.map((p) => (
          <button
            key={p.mint}
            type="button"
            onClick={() => {
              setMint(p.mint);
              void run(p.mint);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {check && c && (
        <>
          <div className="grid">
            <div className="card">
              <div className="label">{check.token.name}</div>
              <div className="value">{usd(check.token.priceUsd)}</div>
            </div>
            <div className="card">
              <div className="label">Holders</div>
              <div className="value">{check.info.holdersCount?.toLocaleString('en-US') ?? 'n/a'}</div>
            </div>
            <div className="card">
              <div className="label">Top 40 hold</div>
              <div className="value">{c.supplyPct.toFixed(1)}%</div>
            </div>
            <div className="card">
              <div className="label">Supply with a known buy price</div>
              <div className="value">{c.knownSupplyPct.toFixed(1)}%</div>
              <div className="meter" aria-hidden="true">
                <span style={{ width: `${Math.min(100, c.knownSupplyPct)}%` }} />
              </div>
            </div>
            <div className="card">
              <div className="label">Their average buy price</div>
              <div className="value">{usd(c.avgBuyUsd)}</div>
            </div>
          </div>
          <p className="note">
            {c.withBasis} of {c.holders} top holders have a known buy price. The rest of the supply will be priced from the trade tape (next build step).
          </p>
        </>
      )}

      <footer>Data by CoinGecko API</footer>
    </div>
  );
}
