# The token view

`/?mint=<address>&view=waterline` is the full read of one token. Since Day 8 it is built around the chart: the chart and the what-if readout come first, the key numbers sit beside them on wide screens, and a sticky jump bar leads to the rest (where you stand, the cheapest exit, the walls, snapshots and sources).

## The chart

30 days of 4-hour candles from CoinGecko (`ohlcv/hour?aggregate=4&limit=180`), switchable to the last 7 days with no extra call. Drawn over it:

- the holders' **avg entry** (rose), the supply-weighted average buy price;
- the **breakeven walls** within 8× of the traded range, as bands whose opacity follows their strength;
- **you**, the chosen wallet's average buy price, when there is one;
- on the right, the **cost-basis profile**: how much of the priced supply was bought at each price, rose above today's price and mint below it.

The price axis turns logarithmic when the range spans more than 3×, which is most long-tail tokens over 30 days.

## What if

The rail right of the plot is a slider. Drag anywhere on it, or focus it and press ↑/↓ (1% a step, 10% with Shift, Escape to clear), and a dashed lilac line marks the price. The panel under the chart recounts, at that price:

| Line                   | How                                                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Move                   | target ÷ today's price − 1                                                                                                         |
| Underwater             | every priced position recounted against the target, holder by holder (not from the average), compared with today                   |
| vs avg entry           | target ÷ the holders' avg entry − 1                                                                                                |
| Walls crossed          | the walls between today's price and the target, and their share of today's underwater supply: who gets their money back on the way |
| Your position (if any) | balance × target, against your average and against today                                                                           |

The handle snaps to the next wall, the avg entry and your breakeven when dragged within 8 pixels of them, and the same levels are one-click jumps above the readout. The price goes into the link as `at=` (four significant digits), so "what if it got here" can be shared; **Copy link** copies it.

It is arithmetic on the holders Fathom priced today. It isn't a forecast, and it doesn't model holders selling on the way up.

## The exit slider

The cheapest exit's size is a slider on a log track from $10 to $1m (further when your position is bigger), so $50 and $50k are equally easy to reach. It snaps to $100, $1k, $10k and your whole position, which also show as ticks. With a wallet chosen, the label says what share of your position the size is.

Under it, a small curve plots the **all-in cost of the cheapest route at every size** on the same log scale (32 sizes, each priced with the same pool model as the table), with a dot at the size picked. Where the curve turns up is where the token's pools run out of depth. It costs no extra calls: it reuses the pools already loaded.

## The glossary

Every term with a dotted underline (avg entry, underwater, breakeven wall, coverage, the exit's columns and more) shows a one-line definition on hover, focus or tap, with a link to its entry on [`/glossary`](https://fathomsolana.xyz/glossary). Both come from `src/ui/glossary.ts`, so the card and the page never disagree.
