<p align="center">
  <img src="docs/images/banner.svg" alt="Fathom: know where you stand on any Solana token" width="100%" />
</p>

<p align="center">
  <a href="https://fathomsolana.xyz"><b>Try Fathom</b></a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

<p align="center">
  <img alt="Built on Solana" src="https://img.shields.io/badge/built%20on-Solana-1a0f1f?logo=solana&logoColor=ff8fa3" />
  <img alt="Data by CoinGecko" src="https://img.shields.io/badge/data%20by-CoinGecko-1a0f1f" />
  <img alt="Analytics track" src="https://img.shields.io/badge/hackathon-Long%20Tail%20·%20Analytics-1a0f1f" />
</p>

---

## Know where you stand

Every token has a crowd of holders who bought at different prices. Some are sitting on profits. Many are underwater and waiting to break even. Where they bought decides where the selling pressure is.

For Bitcoin and Ethereum, tools like Glassnode show this clearly. For the thousands of smaller Solana tokens, nobody does.

**Fathom does it for any Solana token.** Search by name, $ticker or address and see who is in profit, where the sellers are waiting, how your own entry compares, and the cheapest place to exit.

## What you get

<p align="center">
  <img src="docs/images/token-view.svg" alt="Fathom token view: the holders' avg entry, breakeven walls, your position and the cheapest exit" width="100%" />
  <br /><sub>Design preview with sample data</sub>
</p>

**The holders' avg entry.** The average price holders paid. When the price sits below it, most holders are underwater, and the chart shows exactly how much of the supply that is.

**Breakeven walls.** Price levels where a large share of holders would get their money back. These are where sellers tend to wait, so they act like resistance.

**Where you stand.** Connect a wallet and see your own position on the map: whether you bought earlier or later than most holders, and how your timing compares with the token's best traders.

**The cheapest exit.** Every pool that trades the token, compared side by side, so you know where to buy or sell at your size.

**Proof you can share.** Save a snapshot of any analysis on Solana with one click. Anyone can check later that it was made at that time and not changed since.

**On the sites you already use.** The [browser extension](docs/extension.md) puts the holders' avg entry in the corner of token pages on DEX Screener, Birdeye, Solscan, GeckoTerminal, pump.fun, Jupiter and GMGN. Get it from [fathomsolana.xyz/extension](https://fathomsolana.xyz/extension).

**Find any token fast.** Search by name, $ticker or address from the home page, or press **Ctrl K** (**⌘ K**) on any page. Copies with the same name but no real trading rank below the real token, and the tokens you opened last are one click away ([how search works](docs/search-home.md)).

**Quick to get around.** Press `/` to search, `g` then `b`, `w`, `p` or `v` to jump to the board, watchlist, portfolio or verify, and `?` for every shortcut. On a phone the sections fit one row and the chart keeps readable labels.

## Who it's for

- **Traders** deciding whether to hold, buy the dip or take profit
- **Researchers and analysts** who want verifiable, timestamped calls
- **Communities and token teams** who want to understand their holder base

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/images/home.png" alt="Fathom's home page: search any Solana token by name, $ticker or address, with the six hottest Solana pools from CoinGecko" /><p align="center"><b>Search any Solana token</b></p></td>
    <td width="50%"><img src="docs/images/token.png" alt="Fathom's token view for USELESS: the holders' avg entry, how much of the supply is underwater, breakeven walls on the chart and the nearest wall" /><p align="center"><b>Avg entry, underwater supply and breakeven walls</b></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/board.png" alt="The Underwater Board: trending Solana tokens ranked by how much of their supply is underwater, with avg entry, gap, next wall and coverage" /><p align="center"><b>The Underwater Board</b></p></td>
    <td width="50%"><img src="docs/images/verify-day5.png" alt="A snapshot's public verify page: the avg entry and walls as written on Solana, checked against CoinGecko's price at that time" /><p align="center"><b>Snapshots on Solana, with a public verify page</b></p></td>
  </tr>
</table>

## How CoinGecko API is used

CoinGecko's onchain (GeckoTerminal) API for Solana is where every number in Fathom comes from. All calls go through `/api/cg`, an edge function that adds the key server-side and forwards only an allow-list of read-only paths ([`api/_policy.ts`](api/_policy.ts)), with edge caching tuned per endpoint.

| Endpoint                                                           | What Fathom uses it for                                                                                                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `/onchain/networks/solana/tokens/{mint}`                           | Token header: price, market cap, liquidity, volume, holder count                                                                               |
| `/tokens/{mint}/top_holders` (with PnL details) and `/top_traders` | Known average buy prices of the biggest holders and the most profitable traders                                                                |
| `/tokens/{mint}/trades/range`                                      | The trade tape Fathom replays to estimate everyone else's buy price                                                                            |
| `/tokens/{mint}/ohlcv/{minute,hour,day}`                           | The 7 and 30-day chart, and the price check on snapshot verify pages                                                                           |
| `/tokens/{mint}/pools`                                             | Every pool that trades the token, with reserves and fees, for the cheapest exit; SOL's price (from WSOL's pools) for pricing swaps paid in SOL |
| `/tokens/multi/{mints}`                                            | Watchlist, ticker tape and portfolio prices, up to 30 tokens per call                                                                          |
| `/onchain/networks/solana/trending_pools`                          | The Underwater Board and the home page's trending strip                                                                                        |
| `/onchain/search/pools`                                            | Search by name, $ticker or address                                                                                                             |

From that data Fathom computes the holders' avg entry, breakeven walls, how much of the supply is underwater, where a wallet stands and the cheapest exit. Every page credits **Data by [CoinGecko API](https://www.coingecko.com/en/api)**, linked as the attribution guide asks. See [how the waterline is computed](docs/waterline-check.md).

## How Solana is used

- **Any SPL token.** Fathom analyses any Solana token by mint, from either token program.
- **Wallets.** Connect Phantom, Solflare, Backpack or any Wallet Standard wallet, or paste any address. Fathom reads the wallet through `/api/rpc`, an edge proxy that forwards only read-only calls (`getTokenAccountsByOwner`, `getSignaturesForAddress`, `getTransaction`, `getSignatureStatuses` and a recent blockhash), and prices each swap from the USDC or SOL paid to work out your own entry.
- **Verifiable snapshots.** One click writes the analysis into an SPL Memo (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) transaction signed by your wallet. It moves no tokens and costs one network fee. Anyone can open `/verify/<signature>` to read it back from mainnet and check its signer, time and price. See [how snapshots work](docs/snapshots.md).
- **Read-only by design.** The only thing Fathom ever asks a wallet to sign is a snapshot, and only when you press save.

## Built during the hackathon

Everything in this repo was built from **3 Dec 2026** onwards, for the Long Tail hackathon: the first commit is the initial commit on 3 Dec. In order: the live data check, the avg entry and breakeven walls, wallet connect and "where you stand", the cheapest exit, snapshots on Solana with a verify page, the Underwater Board, a reskin, a chart-first token view with "what if", watchlist, alerts, portfolio and share cards, the browser extension, and a new home page with search. The day-by-day story, with screenshots of each step, is in [docs/build-log.md](docs/build-log.md).

## Roadmap

- [x] Live token data check
- [x] The holders' avg entry and breakeven walls for any token
- [x] Wallet connect and "where you stand"
- [x] Cheapest exit across pools
- [x] One-click snapshots on Solana, with a public verify page
- [x] The Underwater Board: trending tokens ranked by how many holders are underwater
- [x] One look across every page: the top bar, wallet chip, avg-entry wording and loading skeletons
- [x] A token view rebuilt around the chart, with a draggable "what if" price, an exit slider and a glossary
- [x] Watchlist, alerts, portfolio, board filters, a verify receipt and share cards
- [x] Browser extension that shows the holders' avg entry on the sites you already use, a phone layout and keyboard shortcuts
- [x] A new home page and search by name, $ticker or address from any page (Ctrl K), with recent tokens, a richer token header and a 404 page

## Setup

Requires Node 24+ and pnpm 12 (`corepack enable` installs the pinned version).

1. Clone the repo and install: `pnpm install`
2. Copy the example environment: `cp .env.example .env`
3. Add your CoinGecko API key as `COINGECKO_API_KEY`. Fathom needs a paid (Analyst) plan for top holders, top traders, `trades/range` and `holders_chart`, so keep `COINGECKO_PLAN=pro`. The key is only read server-side and is never bundled.
4. Optionally set `SOLANA_RPC_URL` to a keyed mainnet RPC (Helius, Triton, QuickNode) for faster wallet histories. Empty uses public mainnet.
5. Run `pnpm dev` and open http://localhost:5173.

`pnpm test` runs the unit tests, and `pnpm build` builds the app and packs the extension zip. To deploy on Vercel, set the same variables in the project's environment. Command-line tools:

```bash
pnpm waterline         # print the holders' avg entry for a few live tokens
pnpm position <mint> <wallet>   # print where a wallet stands in a token
pnpm exits [<mint>] [--size 500,5000] [--buy] [--jupiter]   # print the cheapest exit, optionally checked against Jupiter
pnpm snapshot <mint>             # print the memo a snapshot would write (--devnet writes one with a throwaway key)
pnpm snapshot --verify <sig>     # read a snapshot back from mainnet, with the verify page's checks
pnpm board [--duration 1h] [--compare]   # the Underwater Board for live trending tokens, optionally checked against the full read
pnpm ext:build                   # build the browser extension into extension/dist (load it unpacked in Chrome or Edge)
```

Wallet lookups go through `/api/rpc`, a small edge proxy that forwards only five read-only Solana calls: three to read a wallet, plus a recent blockhash and signature statuses for snapshots. The wallet sends a snapshot itself, so the proxy never sends anything. It uses public mainnet unless `SOLANA_RPC_URL` is set; a keyed RPC makes long wallet histories faster.

## Credits

Data by [CoinGecko API](https://www.coingecko.com/en/api) · Built on [Solana](https://solana.com)
