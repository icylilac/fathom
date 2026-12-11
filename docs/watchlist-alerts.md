# Watchlist and alerts

## Watchlist

Press **☆ Watch** on a token's view, or the star on any board row, to add it. The list lives in this browser's `localStorage` (`fathom.watchlist`, at most 30 tokens). Nothing is sent anywhere, and other open tabs pick up changes straight away.

Each entry remembers two things besides the token:

- **the price when it was added**, for "since added";
- **the last full read**: the holders' avg entry, the next wall above the price and the underwater share, noted whenever the token's view finishes loading.

[`/watchlist`](https://fathomsolana.xyz/watchlist) prices every watched token with one CoinGecko call (`onchain/networks/solana/tokens/multi/<up to 30 mints>`), every minute while the tab is visible. It shows the live price, the change since added, the gap to the avg entry and the distance to the next wall. The last two come from the last full read, so opening a token refreshes them. The same prices run along the **ticker tape** under the top bar on every page. With more than four tokens it scrolls, pauses on hover, and stays still when reduced motion is on.

The proxy accepts `tokens/multi` with 1 to 30 addresses and nothing else, and it shares each answer at the edge for a minute.

## Alerts

Rules are set on a token's view:

| Rule                   | Level                                                | Direction                                          |
| ---------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| Crosses the next wall  | the nearest breakeven wall above the price           | up                                                 |
| Reclaims the avg entry | the holders' avg entry                               | up from below; "loses" it if the price is above it |
| Hits my breakeven      | your average buy price (needs a wallet with a basis) | towards it                                         |
| Custom price           | any price you type                                   | towards it                                         |

The direction is set from the price when the rule is made, so a rule fires the first time a check finds the price at or past its level. Each rule fires once. Rules live in `localStorage` (`fathom.alerts`, at most 50) and are listed on the watchlist page, where fired ones can be cleared.

**Checks run while a Fathom tab is open.** Every page mounts one checker that prices the tokens with waiting rules every minute, using the same `tokens/multi` call (cached, so it costs nothing extra when the watchlist asks too). A fired rule shows as a browser notification if you allowed them (Fathom asks the first time you set a rule), and always as a toast in the page. A price that crosses a level and comes back between two checks can be missed. The browser extension (Day 10) takes over background checks through `chrome.alarms`.
