# The Underwater Board

`/board` ranks the Solana tokens trending right now by how much of their supply is underwater: held by wallets that paid more than today's price. It answers "which of the hot tokens have a crowd of holders waiting to break even?" without opening them one by one.

## Where the list comes from

CoinGecko's `onchain/networks/solana/trending_pools`, over the last 1, 6 or 24 hours (6 by default). It ranks pools, not tokens, so Fathom:

- takes the side of each pool that isn't SOL, USDC or USDT, so a `SOL / TOKEN` pool still counts for the token;
- keeps each token once, at its best-ranked pool;
- pages on (20 pools a page, at most 3 pages) until it has 20 distinct tokens.

`trending_search` was skipped on purpose: in the [spike](spike-report.md) it returned no Solana pools.

## How each token is read

Each token goes through the same engine as the token view (top holders, top traders and a replay of the trade tape, merged and reconciled), on a lighter budget:

|                 | Board (quick)                           | Token view (full)      |
| --------------- | --------------------------------------- | ---------------------- |
| Top holders     | 40                                      | 40                     |
| Top traders     | 50                                      | 50                     |
| Tape            | 5 pages, the latest 500 trades over $10 | 25 pages, 2,500 trades |
| Candles         | skipped                                 | 4-hour, 30 days        |
| CoinGecko calls | 8                                       | 29                     |

Twenty tokens cost about 160 calls. Six tokens are read at once, since each token's tape pages have to come one after another, and every row shows up as soon as its token is done. On the Analyst plan a full board takes under a minute, and the first rows arrive within seconds. The trending list is shared at the edge for three minutes, and holders and traders for ten.

A token that fails (a 404 or a timeout) gets a "couldn't read" row. It never stops the rest of the board.

## How it ranks

- **Most underwater** (default): the share of the priced supply held above the current price, highest first.
- **Furthest below avg entry**: the price against the holders' avg entry, lowest first.
- **Nearest wall**: the closest breakeven wall above the price, closest first.
- **Trending rank**: CoinGecko's order.

Ties go to the better trending rank. A token with no answer for the sort key goes last.

**Thin coverage sinks.** A token where under 8% of the supply has a known buy price is ranked below every token Fathom can stand behind, whatever its numbers, and its row is dimmed. Otherwise an old token with one priced whale could top the board at "100% underwater". "Hide thin coverage" drops those rows instead. Trending-rank order ignores coverage, because it is CoinGecko's order, not Fathom's.

The headline counts only tokens with partial or good coverage: "7 of 17 trending tokens have most of their holders underwater", with the median gap to the holders' avg entry and how many tokens were left out for thin coverage.

## How close the quick read gets

`pnpm board --compare` reads every token again on the full budget and prints the difference. The [board check](board-check.md) from 8 Dec 2026, over 19 tokens:

- The median difference in "underwater" was **2.2 percentage points**.
- The top seven were the same seven tokens on both budgets, in a slightly different order.
- The largest miss was **24 points**, on a token whose pool was an hour old. For young, busy tokens, 500 trades cover only the last few minutes, and the full tape adds a lot of priced supply (48% → 68% here). The quick read usually puts fewer of these holders underwater than the full read does.

So the board is a reliable shortlist, not the final word. Opening a token runs the full read, and that's the number to act on.

## Linking

The window, sort and coverage choice live in the address, with defaults left out: `/board?d=1h&sort=gap&low=hide`. A row links to the token view with `&from=board`, so the token view's back link returns to the board.

## In the terminal

```bash
pnpm board                        # top 20 trending over 6h, quick read, ranked
pnpm board --duration 1h --limit 10
pnpm board --full                 # the full 25-page tape for every token
pnpm board --compare --write      # quick against full, saved to docs/board-check.md
```

## Filters, leaderboard and what changed (Day 9)

- **Filters**, kept in the link: pool age (`age=24h|7d|older`), market cap by CoinGecko's market cap or FDV (`cap=micro|small|mid|large`: under $1M, $1M–$10M, $10M–$100M, over $100M), near a wall (`wall=near`: the next wall within +20%) and good coverage only (`cov=good`). They hide rows; they don't change the ranking or the places.
- **Leaderboard**: places are numbered, the top three among trusted rows are lit, and each row has a ☆ to watch it.
- **What changed**: when a read finishes, the board compares it with the last read this browser saved for the same window (`localStorage`, `fathom.board.<window>`, ranked by most underwater), then saves the new one. It lists walls reached since, new tokens, moves of 3 places or more, swings of 5 points or more in the underwater share, and tokens that dropped off, up to 8 lines.
