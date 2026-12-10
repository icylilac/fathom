# Portfolio

[`/portfolio`](https://fathomsolana.xyz/portfolio) shows every token the chosen wallet holds, and where it stands in each of its biggest holdings.

1. **Holdings.** Two `getTokenAccountsByOwner` calls, one for each token program (SPL Token and Token-2022), summed by mint, with empty accounts dropped. The RPC proxy allows a `{ programId }` filter for those two programs only.
2. **Prices.** The 90 largest holdings by amount are priced through `tokens/multi`, 30 to a call, and sorted by value. Positions under $1 count as dust.
3. **The top 5 (or 10).** Each of the biggest gets the board's quick read (top holders, top traders and the latest 500 trades, about 8 CoinGecko calls), then the wallet is placed on it with the same position lookup as the token view, capped at 20 transaction reads. One token is read at a time, and rows fill in as they finish.

Each row shows the value, what you paid and where that number came from, your P/L, "bought lower than X%" of the other priced supply, the price against the holders' avg entry, and the next wall. Smaller holdings are listed with their value only. Reading the top 5 costs about 45 CoinGecko calls. The top 10 costs about twice that, so it's a choice, not the default.
