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

## Today

Search any Solana token and Fathom draws its **avg entry** and **breakeven walls** over the last 30 days of price, with how much of the supply is underwater.

Then connect a wallet (Phantom, Solflare, Backpack or any Wallet Standard wallet), or paste any address, and Fathom puts it **on the map**: what you paid against everyone else, how far you are from breaking even, the sellers waiting between here and your breakeven, and how your entry compares with the token's most profitable traders. A "you" line marks your average on the chart. Fathom only reads the public address. The one thing it ever asks a wallet to sign is a snapshot, and only when you press save.

<p align="center">
  <img src="docs/images/token-view-day3.png" alt="Fathom's token view with a wallet placed on the map: its P/L, rank among holders, sellers ahead of it and the best traders, and a 'you' line on the chart" width="85%" />
</p>

And when it's time to move, Fathom shows **the cheapest exit**: every pool that trades the token, quoted at your size, cheapest first. It counts each pool's price against the market, its fee and its price impact. Pick $100, $1k, $10k, your whole position or any amount, to sell or to buy. If splitting the trade across pools gets you more, it shows the split. With a wallet connected, it also says what the sell would realize against what you paid, and how far the price has to rise to break even once exit costs are counted.

<p align="center">
  <img src="docs/images/token-view-day4.png" alt="Fathom's cheapest-exit panel: a $25,000 USELESS sell quoted across every pool, the cheapest first, with a three-pool split and the loss against the wallet's average" width="85%" />
</p>

Found something worth keeping? **Save it on Solana.** One click writes the holders' avg entry as it stands, with its walls, into a Solana memo signed by your wallet. It moves no tokens and costs one network fee (about 0.000005 SOL). Every snapshot gets a public page at `/verify/<signature>`. The page reads the snapshot back from the chain, shows who signed it and when, and checks its price against CoinGecko's candles from that moment. Then it shows what happened next: where the price went, whether holders got back to their avg entry, and which walls it reached. Your own position is left out unless you choose to include it.

<p align="center">
  <img src="docs/images/verify-day5.png" alt="Fathom's verify page for a USELESS snapshot: the holders' avg entry and walls as written, what the price did since, and checks for the chain record, the signer, the timing and the price against CoinGecko" width="85%" />
  <br /><sub>The verify page for a test snapshot. Its checks and "since then" run on live CoinGecko data.</sub>
</p>

Don't know which token to look at? **The Underwater Board** at [`/board`](https://fathomsolana.xyz/board) reads the 20 Solana tokens trending right now and ranks them by how much of their supply is underwater. Each row shows the holders' avg entry, how far the price is from it, the next breakeven wall and how much of the supply Fathom could price. Tokens with too little priced supply sink to the bottom, so a sliver of data can't top the board. Pick the last 1, 6 or 24 hours, sort by the gap or the nearest wall, and open any row for the full read.

<p align="center">
  <img src="docs/images/board-day7.png" alt="The Underwater Board: 6 of 16 trending Solana tokens have most of their holders underwater, ranked with each one's avg entry, gap, next wall and coverage, gains in mint and losses in rose" width="85%" />
  <br /><sub>The board on live trending tokens. Rows fill in as each token is read.</sub>
</p>

Every page shares **one bar along the top**: Check, the Underwater Board, Watchlist, Portfolio and Verify. It also holds the network, a read-only badge and your wallet, shown as a chip with an identicon drawn from its address. Pick a wallet once and every page knows it. Prices, percentages and addresses are set in a monospaced face so they line up. Gains are mint with ▲ and losses rose with ▼. Each read says how long ago it was taken, with a ↻ to read it again. While something loads you see its shape, not a spinner, and that shimmer stops when your system asks for reduced motion.

<p align="center">
  <img src="docs/images/token-day7.png" alt="Fathom's token view in the day 7 look: the top bar with the network, read-only badge and wallet, the holders' avg entry with its gap in rose, and when the numbers were read" width="85%" />
</p>

Paste any snapshot's signature or explorer link at [`/verify`](https://fathomsolana.xyz/verify) to open its public page.

The token view is **built around the chart**, with the key numbers beside it and a sticky bar that jumps to each section. Switch the chart between 7 and 30 days. Then ask **what if**: drag the rail beside the chart to any price, or jump to the next wall, the avg entry or your breakeven, and Fathom recounts who would be underwater there, which walls the move crosses and what your position would be worth. The price goes into the link, so a "what if it got here" view can be shared. The exit's size is now **a slider** from $10 to $1m, with a curve under it showing how the all-in cost grows with size, so you can see where the pools run out of depth. Any underlined term opens a one-line definition, and every term has a fuller entry on [`/glossary`](https://fathomsolana.xyz/glossary). See [the token view](docs/token-view.md).

<p align="center">
  <img src="docs/images/token-day8.png" alt="Fathom's Day 8 token view for USELESS: the chart with walls and the avg entry, a what-if line dragged to $0.120, the readout saying 40% of priced supply would be underwater and two walls crossed, and the key numbers beside the chart" width="85%" />
</p>

<p align="center">
  <img src="docs/images/exit-day8.png" alt="The cheapest exit with the size slider at $25k and the all-in cost curve under it, rising past $100k" width="85%" />
  <br /><sub>What if USELESS went to $0.12, and a $25k sell on the slider, on live data.</sub>
</p>

Then **keep watching**. Star any token, or any row on the board, and it joins your [watchlist](https://fathomsolana.xyz/watchlist) and a ticker tape along the top of every page, with its price since you starred it and its gap to the avg entry. Set **alerts** on a token: when it crosses its next wall, reclaims the avg entry, hits your breakeven, or reaches any price you pick. Fathom checks every minute while a tab is open and tells you with a browser notification. The board gains filters (pool age, market cap, near a wall, good coverage only), leaderboard styling, and a **What changed** feed that compares this read with your last one. [`/portfolio`](https://fathomsolana.xyz/portfolio) lists every token a wallet holds and places it on its five or ten biggest. The verify page now reads like a receipt, with a stamp, status lights and the memo set like code, and lists your other snapshots of the same token. Any token or snapshot can become a **share card**: a 1200×630 image drawn in your browser, with a post-to-X link. See [watchlist and alerts](docs/watchlist-alerts.md) and [portfolio](docs/portfolio.md).

<p align="center">
  <img src="docs/images/board-day9.png" alt="The Underwater Board with its filter row, a What changed feed noting that TWO reached the wall it was below last time, and the top three places lit as a leaderboard, each row with a star to watch it" width="85%" />
  <br /><sub>The board on a second live read: filters, What changed, and the leaderboard.</sub>
</p>

How it works, briefly:

- **Buy prices come from three places.** CoinGecko's top holders and top traders where it knows them, and Fathom's own replay of the token's recent trades for everyone else. Each number keeps its source.
- **Average cost, not FIFO.** A holder breaks even at the average they paid for what they still hold, and that is also how CoinGecko reports it, so the sources line up.
- **Walls are clusters.** Fathom buckets underwater buy prices and finds the peaks: the levels where many holders would get their money back at once.
- **It tells you how much to trust it.** Every view shows how much of the supply has a known buy price, and warns when that share is low. For old tokens like BONK it is a sliver, and Fathom says so. See the [live check](docs/waterline-check.md).
- **Your own buy price, from the best source there is.** CoinGecko's top holders or top traders if they list you, the trade tape if you traded recently, and otherwise your own transactions read from Solana: each swap priced from the USDC or SOL you paid, transfers at the market price. Fathom says which source it used and how much of your balance it explains, and you can type your real entry if you know better. See the [position check](docs/position-check.md).
- **"Where you stand" is about supply, not wallets.** "You bought lower than 68%" means 68% of the priced supply held by others paid more than you did.
- **A snapshot proves when, not who computed it.** The chain shows which wallet wrote the memo and when, and it can't be backdated. It can't prove the numbers weren't edited before signing, so the verify page checks the price against CoinGecko at that time and says plainly what it can't check. See [how snapshots work](docs/snapshots.md).
- **The board is a quick read.** Each trending token gets the same engine on a lighter budget: its latest 500 trades instead of 2,500, about 8 calls instead of 29. Checked against the full read on 19 live tokens, the underwater share landed within a median 2.2 points, with the same top seven. Young, busy tokens can miss by more, which is why every row opens the full read. See [how the board works](docs/board.md) and the [board check](docs/board-check.md).
- **Exit quotes come from pool reserves.** Each pool is estimated as a constant-product pool from its CoinGecko reserves, with its fee taken off. Checked against Jupiter's live quotes, that lands within 0.1% for constant-product pools. Private market makers that CoinGecko doesn't list can beat it, and the panel says so. See [how it's estimated](docs/exit-model.md) and the [exit check](docs/exit-check.md).

One early finding shaped the plan: for most tokens, the largest holders' buy prices aren't published anywhere. So Fathom reconstructs them from each token's trading history instead.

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

## Built with

Solana for wallets and verifiable snapshots, and CoinGecko's onchain data for prices, holders and trades.

## For developers

```bash
pnpm install
cp .env.example .env   # add a CoinGecko API key (and optionally SOLANA_RPC_URL)
pnpm dev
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
