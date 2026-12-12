# Search and the home page

<p align="center">
  <img src="images/home-day11.png" alt="Fathom's home page: the search, trending tokens and what you get for any token" width="100%" />
</p>

## Search by name, $ticker or address

The search box on the home page, and the palette that **Ctrl K** (**⌘ K** on a Mac) opens over any page, take three kinds of input:

| You type                                                   | Fathom                                             |
| ---------------------------------------------------------- | -------------------------------------------------- |
| a token address                                            | offers to open it straight away; Enter opens it    |
| a Solscan, Birdeye or CoinGecko link with an address in it | pulls the address out and offers it the same way   |
| a name or ticker (two letters or more, `$` optional)       | searches CoinGecko after a short pause as you type |

Names go to CoinGecko's `onchain/search/pools` with `network=solana`, which the proxy already allowed. The endpoint answers with pools, so the same token comes back once per pool. `src/search/parse.ts` folds them into one hit per token. It takes the side of each pool that isn't SOL, USDC or USDT, adds up liquidity and volume across the token's pools, and takes the price and 24h change from its deepest pool.

**Ranking.** Exact symbol matches come first, with or without a `$` (CoinGecko lists dogwifhat as `$WIF`). The rest are sorted by the geometric mean of liquidity and 24h volume. Liquidity alone is easy to fake. In a live search for "bonk", a copy with one $1.7M pool that traded $1 in a day ranked above the real BONK, which has $0.7M across 15 pools and $240K of volume. Volume alone rewards wash trading in shallow pools. A token needs both to rank, and the real one has both.

An answer that arrives after the text has changed is dropped, so a slow search for "bo" can't replace the results for "bonk". The last hits stay on screen while the next search runs.

The list is an ARIA combobox: arrow keys move through it and wrap, Enter opens the highlighted token (or the top hit, or the pasted address), and Escape closes the list and then clears the text. `/` focuses the page's own search box, or opens the palette on pages without one.

## Recent tokens

Every token whose view finishes loading becomes a recent one, however it was reached: search, the board, a shared link or an alert. The list lives in `localStorage` (`fathom.recent`, at most 8, newest first). It keeps only what's needed to draw a row: address, symbol, name and logo. No prices and no wallets. The search list shows the recent tokens before anything is typed, and the home page shows them next to the watchlist. Both have a Clear button.

## The home page

- **Hero**: the search, and four well-known tokens to try.
- **Trending on Solana now**: the top six trending tokens over 6 hours, with price, 24h change, volume and market cap, plus the biggest 24h move among them. It's one `trending_pools` call for the board's default window and first page, so the edge cache usually answers it from a board visit.
- **Pick up where you left off**: watched and recent tokens, shown only when there are any.
- **What you get for any token**: a tile for each feature. The small drawings are diagrams, not data: they carry no numbers, so nothing on them can be mistaken for a reading.
- **How Fathom reads a token**: known buy prices, the trade tape for the rest, and one honest read that says when coverage is thin.
- **The extension**: a link to `/extension`.

The old data check (price, holder count and how much of the supply has a known buy price) is gone from the home page. All of it lives in the token view now, so old `?mint=<address>` links open the token view directly.

## Also in Day 11

- **Token header**: the token's logo, a strip with market cap (or FDV, labelled, when CoinGecko has no circulating supply), liquidity and 24h volume, the address with a copy button, and links to Solscan and GeckoTerminal.
- **Board rows** open their token from anywhere on the row. The token link, the star and selected text keep working as before.
- **Not found**: an unknown path shows a 404 page with the search, instead of quietly showing the home page.
- **Top bar**: a search button that opens the palette. "Check" is now **Home**, and the bar stays on one row from 860px up.
- **Every page has a tab title**, all set through one `usePageTitle` hook.
- **Footer** with the glossary, extension and verify links, and a line about shortcuts.
- **Keyboard focus** shows a lilac ring on every link, button and control.
