# How Fathom estimates the cheapest exit

The cheapest-exit panel answers one question: **if I sell (or buy) this much right now, which pool gives me the most, and how much do I lose on the way?** It uses one CoinGecko call per token, `GET /onchain/networks/solana/tokens/{mint}/pools?include=dex,base_token,quote_token`, which returns the token's 20 busiest pools.

## From pools to quotes

1. **Read each pool from the token's side.** CoinGecko lists pools where the token is the quote token too (`BOP / Bonk`). Fathom reads the token's price from whichever side it is on, and records the other token (`src/cg/parse.ts`, `parsePools`).
2. **Keep the direct pools.** A pool counts as an exit when its other side is SOL, USDC, USDT or USD1. Pools paired with another long-tail token are listed but not ranked, because leaving through them is a second swap.
3. **Drop stale prices.** A pool more than 3% off the market that traded under $1,000 or fewer than 20 times in 24 hours is probably not being arbitraged. Its price is unlikely to fill, so it is not ranked.
4. **Estimate each pool as constant product** (`src/exit/depth.ts`). CoinGecko gives a pool's reserves in USD, not its curve. Fathom puts half the reserves on each side and applies x·y = k with the fee taken off the input:

   ```text
   R   = reserves / 2
   in  = size × (1 − fee)
   out = R × in / (R + in)
   ```

   Sells are sized in USD at CoinGecko's token price and valued at the pool's own price, so selling into a pool priced above the market pays more. Buys are sized in USD, and the tokens they get are valued back at the market price.

5. **Rank by all-in cost** (`src/exit/quote.ts`). The cost is what the trade loses against trading the whole size at the market price for free. It combines the pool's price gap, its fee and its price impact in one number.
6. **Split when it pays** (`src/exit/split.ts`). The trade is handed out in 200 chunks, each to the pool that pays most for the next chunk. Because each pool's output flattens as more goes in, this lands within one chunk of the best split. Legs under 5% are folded back and at most four pools are used, because every extra pool is another hop in the route. The panel shows the split only when it saves at least $1 and 0.1% of the trade.

## Fees

CoinGecko does not send fees. When a pool's name carries a tier (`Bonk / SOL 0.25%`), Fathom uses it. Otherwise it uses the dex's usual fee and marks it with `*` in the panel (`src/exit/fees.ts`):

| Dex                                                 | Pool type        | Assumed fee                                 |
| --------------------------------------------------- | ---------------- | ------------------------------------------- |
| Raydium AMM, CPMM                                   | constant product | 0.25%                                       |
| Raydium CLMM                                        | concentrated     | 0.25% (or the tier in the name)             |
| Orca Whirlpool                                      | concentrated     | 0.30%                                       |
| Meteora DLMM                                        | bins             | 0.30% (dynamic; often higher on new tokens) |
| Meteora DAMM                                        | constant product | 0.25%                                       |
| PumpSwap                                            | constant product | 0.30% (tiered; lower for larger tokens)     |
| pump.fun, letsbonk.fun and other launchpads         | launchpad        | 1–1.25%                                     |
| ZeroFi, SolFi, HumidiFi, Hadron and other prop AMMs | market maker     | 0% (their spread is in the price)           |
| anything else                                       | unknown          | 0.30%                                       |

## How close it gets

[exit-check.md](exit-check.md) compares the estimate with Jupiter's live quotes for the same trade, on three tokens chosen to cover the main cases. Run on 2026-12-06:

- **Constant-product pools: within 0.1%.** Selling $100k of USELESS through its Raydium constant-product pool, Fathom's estimate is 0.07% from Jupiter's direct quote through the same pool type. This is the case the model is exact for.
- **PumpSwap: a fixed 0.2–0.3% gap, from the fee.** For TROLL, Fathom's best pool is 0.26%, 0.26% and 0.20% below Jupiter's direct quote at $1k, $10k and $100k. A depth error would grow with size; this one doesn't, so it is the assumed 0.30% fee, which is too high for a token this size under PumpSwap's tiered fees. The assumption errs on the side of a worse quote.
- **Splits on well-covered tokens: within 0.2% up to $10k.** For TROLL, Fathom's split is 0.01–0.13% from Jupiter's best route up to $10k, and 1.4% at $100k.
- **Private market makers are the blind spot.** BONK's best route at $1k–$10k goes through Scorch, a prop AMM that is not in CoinGecko's pool list. At $10k Jupiter gets 99.4% of the market value while the listed pools give 95.6% split, or 89.5% in the best single pool. At $100k, where the market makers run out of inventory, Fathom's split is again within 4% of Jupiter's best route. The panel says this in its notes: use it to see which public pools carry the depth, and check the final quote in your wallet.
- **Concentrated pools at size.** For USELESS at $100k, Jupiter's best route beats Fathom's split by 4.3%. It routes 22% through an Orca Whirlpool and 40% through Scorch: the Whirlpool's liquidity sits near the price, so it is deeper there than its total reserves suggest.

## What it does not do

- It does not build or send a swap. Fathom only reads public data, and the wallet is never asked to sign anything.
- It does not quote private market makers (Scorch, BisonFi, Deriverse and the like), which aggregators can reach but CoinGecko doesn't list.
- It values SOL at CoinGecko's USD price. Turning SOL into dollars is one more swap, usually under 0.1% on Solana.
- It reads 20 pools. Tokens with hundreds of pools have a long tail of tiny ones that would not change the answer.
