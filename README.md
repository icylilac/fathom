<p align="center">
  <img src="docs/images/banner.svg" alt="Fathom: know where you stand on any Solana token" width="100%" />
</p>

<p align="center">
  <a href="https://fathom-omega-bice.vercel.app"><b>Live app</b></a> ·
  <a href="docs/spike-report.md">Endpoint report</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#run-it-locally">Run it</a>
</p>

<p align="center">
  <img alt="CI" src="https://github.com/icylilac/fathom/actions/workflows/ci.yml/badge.svg" />
  <img alt="Solana" src="https://img.shields.io/badge/Solana-mainnet-1a0f1f?logo=solana&logoColor=ff8fa3" />
  <img alt="CoinGecko API" src="https://img.shields.io/badge/data-CoinGecko%20API-1a0f1f?logoColor=ff8fa3" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-1a0f1f?logo=react&logoColor=ff8fa3" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-1a0f1f?logo=typescript&logoColor=ff8fa3" />
</p>

---

**Fathom** shows where every holder of a Solana token bought in, so you can see who is in profit, where the sellers are waiting, and where _you_ stand. It is cost-basis analytics in the spirit of Glassnode, built for the long tail of tokens that Glassnode will never cover, on top of CoinGecko's onchain data.

Built for the **CoinGecko × Superteam "Long Tail" hackathon**, Analytics track.

## What it shows

<p align="center">
  <img src="docs/images/token-view.svg" alt="Fathom token view design: the waterline, breakeven walls, your position and the cheapest exit" width="100%" />
  <br /><sub>Design preview with sample data. This is the target for the token view.</sub>
</p>

| Layer              | Question it answers                          | What you see                                                                                                           |
| ------------------ | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **The market**     | Who is in profit, and where would they sell? | The **waterline** (holders' average cost), % of supply underwater, MVRV, and **breakeven walls** where sellers cluster |
| **You**            | How does my entry compare?                   | A _you are here_ marker on the map, and your trades against the token's top 50 traders                                 |
| **Where to trade** | Where is the cheapest exit?                  | Every pool for the token, compared with a live Jupiter quote at your position size                                     |
| **Proof**          | Can anyone check this later?                 | One click signs a Solana memo holding a hash of the snapshot, with a public verify page                                |

## Status

**Day 1 of 9 is done: the foundations.** The app is live and runs a real data check.

<p align="center">
  <img src="docs/images/app-day1.png" alt="The Day 1 data check on live CoinGecko data" width="85%" />
</p>

- [x] CoinGecko proxy that keeps the key on the server, with an allow-list
- [x] Client with rate limiting, retry and caching, plus parsers for every endpoint, tested on real responses
- [x] Endpoint check across 5 live tokens ([report](docs/spike-report.md))
- [x] Data-check screen, CI, and Vercel preview and production deployments
- [ ] Day 2–4: cost-basis engine from the trade tape, waterline and walls, the token view
- [ ] Day 5–6: wallet connect and _you are here_
- [ ] Day 7: pools and the cheapest exit
- [ ] Day 8–9: attestation, the Waterline Board, polish

### What the Day 1 check found

> Top holders rarely come with a buy price: across the tested tokens, a known cost basis covered **0–29% of supply** (0% for BONK). The biggest holders are usually pools, exchanges or wallets older than the index. So the **trade tape is Fathom's main cost-basis source**, and top holders tell us _who_ holds rather than _at what price_. Top traders only exist for tokens created after September 2023.

## How it works

```mermaid
flowchart LR
  B[Browser] -- /api/cg/* --> P[Edge proxy<br/>adds key · allow-list · edge cache]
  P --> CG[(CoinGecko<br/>onchain API)]
  B --> C[Client<br/>limiter → retry → cache]
  C --> X[Parsers]
  X --> E[Cost-basis engine<br/>Day 2]
  B -. wallet, memo .-> S[(Solana)]
```

The API key never reaches the browser. The same allow-list guards the Vercel Edge function in production and the Vite proxy in development:

```ts
// api/_policy.ts
const ALLOWED: RegExp[] = [
  /^onchain\/networks\/solana\/tokens\/[1-9A-HJ-NP-Za-km-z]{32,44}(\/(info|pools|top_holders|top_traders|holders_chart|trades|trades\/range|ohlcv\/(minute|hour|day)))?$/,
  /^onchain\/pools\/trending_search$/,
  // ...
];
```

Every call goes through one client that stays under the plan's rate limit and retries politely:

```ts
// src/cg/client.ts
export const cg = createClient({ baseUrl: '/api/cg' }); // 400 calls/min, 8 in flight, retry on 429/5xx

const json = await cg.get(`onchain/networks/solana/tokens/${mint}/top_holders`, { holders: 40, include_pnl_details: true });
const coverage = holderCoverage(parseTopHolders(json)); // how much supply has a known buy price
```

The trade tape is paged by cursor and read from the token's side, because CoinGecko's `kind` is relative to the pool:

```ts
// src/cg/trades.ts
const tape = await fetchTape(cg, mint, { from: now - 7 * 86400, to: now, maxPages: 30, minUsd: 5 });
// tape.trades: { wallet, side: 'buy' | 'sell', amount, priceUsd, timestamp }[]
```

### CoinGecko endpoints

| Endpoint                                             | Used for                                                    |
| ---------------------------------------------------- | ----------------------------------------------------------- |
| `tokens/{mint}`                                      | Price, supply, liquidity                                    |
| `tokens/{mint}/info`                                 | Holder count and distribution                               |
| `tokens/{mint}/top_holders?include_pnl_details=true` | The largest holders and, when known, their buy price        |
| `tokens/{mint}/top_traders`                          | The best traders' entries and exits (tokens after Sep 2023) |
| `tokens/{mint}/trades/range`                         | The trade tape, to rebuild each wallet's average cost       |
| `tokens/{mint}/ohlcv/{timeframe}`                    | Price history and the volume profile                        |
| `tokens/{mint}/holders_chart`                        | Holder count over time                                      |
| `trending_pools`, `pools/trending_search`            | The Waterline Board                                         |

A full analysis is planned at about 40–45 calls, most of them pages of the trade tape.

## Run it locally

```bash
pnpm install
cp .env.example .env   # add your CoinGecko Analyst key; never commit .env
pnpm dev               # http://localhost:5173, or http://localhost:5173/?mint=<token address>
```

| Command                        | What it does                                                   |
| ------------------------------ | -------------------------------------------------------------- |
| `pnpm test`                    | Unit tests (Vitest), including parsers on real responses       |
| `pnpm typecheck` · `pnpm lint` | TypeScript strict mode and ESLint                              |
| `pnpm spike`                   | Re-runs the endpoint check and rewrites `docs/spike-report.md` |
| `pnpm build`                   | Production build                                               |

## Deploy

Vercel builds every push: pull requests get a preview, and `main` goes to production. Both show on the repo's Deployments and on each pull request. The project needs these variables for Production and Preview:

| Variable                       | Value                                                         |
| ------------------------------ | ------------------------------------------------------------- |
| `COINGECKO_API_KEY`            | Your CoinGecko Analyst key, used only on the server           |
| `COINGECKO_PLAN`               | `pro`                                                         |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`, so Vercel uses the pnpm version pinned in `package.json` |

## Project layout

```
api/            Edge proxy and its allow-list
src/cg/         CoinGecko client, parsers, trade tape, coverage
src/lib/        Rate limiter, retry, cache
scripts/        Endpoint check (pnpm spike)
docs/           Endpoint report and README images
```

## Credits

Data by [CoinGecko API](https://www.coingecko.com/en/api). Built on [Solana](https://solana.com).
