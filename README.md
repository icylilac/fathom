# Fathom

**Know where you stand on any Solana token.** Paste a token and see who is in profit, where holders bought, how you compare with the best traders, and the cheapest place to exit. Glassnode-style cost-basis analytics for the long tail, built on CoinGecko onchain data.

Built for the CoinGecko × Superteam "Long Tail" hackathon (Analytics track).

## Status

Day 1 of 9: foundations.

- [x] Vite + React 19 + TypeScript, pnpm, CI
- [x] CoinGecko proxy that keeps the API key on the server (Vercel Edge in production, Vite proxy in dev), with an allow-list
- [x] Client with a token-bucket rate limiter (400/min, 8 in flight), retry on 429/5xx with Retry-After, and a per-endpoint cache
- [x] Parsers for token, info, top holders, top traders, trade tape (cursor paging), OHLCV and holder history, tested against real responses
- [x] Endpoint check across 5 tokens: [docs/spike-report.md](docs/spike-report.md)
- [x] Data-check screen: paste a mint, see price, holders and how much supply has a known buy price
- [ ] Day 2: cost-basis engine (rebuild per-wallet average cost from the trade tape)

## What the Day 1 check found

Top holders rarely carry a buy price (0–29% of supply across the tested tokens), so the **trade tape is the primary cost-basis source**, and top holders tell us _who_ holds. Top traders only exist for tokens created after Sep 2023. Details in the [report](docs/spike-report.md).

## How it works

```
Browser ──/api/cg/*──▶ Edge proxy (adds key, allow-list, edge cache) ──▶ pro-api.coingecko.com
   │
   └─ client: limiter → retry → cache → parsers → cost-basis engine (Day 2)
```

| Endpoint                                             | Used for                                                |
| ---------------------------------------------------- | ------------------------------------------------------- |
| `tokens/{mint}`                                      | Price, supply, liquidity                                |
| `tokens/{mint}/info`                                 | Holder count and distribution                           |
| `tokens/{mint}/top_holders?include_pnl_details=true` | Largest holders and, when known, their buy price        |
| `tokens/{mint}/top_traders`                          | Best traders' entries and exits (tokens after Sep 2023) |
| `tokens/{mint}/trades/range`                         | The trade tape, to rebuild each wallet's average cost   |
| `tokens/{mint}/ohlcv/{timeframe}`                    | Price history and the volume profile                    |
| `tokens/{mint}/holders_chart`                        | Holder count over time                                  |
| `trending_pools`, `pools/trending_search`            | The Waterline Board                                     |

## Run it

```bash
pnpm install
cp .env.example .env      # add your CoinGecko Analyst key; never commit .env
pnpm dev                  # http://localhost:5173
pnpm test                 # unit tests
pnpm spike                # re-run the endpoint check, writes docs/spike-report.md
```

The key is only read on the server: the Vite dev proxy locally and the `/api/cg` edge function on Vercel (set `COINGECKO_API_KEY` and `COINGECKO_PLAN=pro` in the project's environment variables).

## Deploy

Vercel builds every push: pull requests get a preview deployment and `main` goes to production. Both appear on the repo's Deployments and on each PR. Set these in the Vercel project for Production and Preview:

| Variable                       | Value                                                         |
| ------------------------------ | ------------------------------------------------------------- |
| `COINGECKO_API_KEY`            | Your CoinGecko Analyst key (server-side only)                 |
| `COINGECKO_PLAN`               | `pro`                                                         |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`, so Vercel uses the pnpm version pinned in `package.json` |

## Credits

Data by [CoinGecko API](https://www.coingecko.com/en/api).
