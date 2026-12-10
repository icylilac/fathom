# Snapshots on Solana

A snapshot is a token's avg entry at one moment, written into a Solana memo by the user's own wallet. It answers a question a screenshot can't: **what did Fathom show, and when?** Every snapshot gets a public page at `/verify/<signature>` where anyone can read it back, check it against independent data, and see what the price did after.

## What gets written

One line of plain text, readable on any explorer:

```text
fathom/1 mint=Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk sym=USELESS t=1796612567 px=0.07984 wl=0.1071 uw=50.71 uws=3.59 kn=7.079 cf=low walls=0.1059:14.02,0.1345:22.33,0.1514:22.14
```

| Key     | Meaning                                                                                 |
| ------- | --------------------------------------------------------------------------------------- |
| `mint`  | the token                                                                               |
| `sym`   | its symbol, letters and digits only                                                     |
| `t`     | when the analysis ran, unix seconds                                                     |
| `px`    | price in USD                                                                            |
| `wl`    | the holders' avg entry: the supply-weighted average buy price                           |
| `uw`    | % of priced supply that is underwater                                                   |
| `uws`   | % of all supply known to be underwater (a floor)                                        |
| `kn`    | % of supply with a known buy price                                                      |
| `cf`    | confidence: `good`, `partial` or `low`                                                  |
| `walls` | up to three nearest breakeven walls, as `price:% of underwater supply`                  |
| `you`   | the signer's own average buy price and balance, as `avg:balance`, only if they opted in |

Numbers keep four significant digits, which is what the panels show. A missing number is `-`. Readers ignore keys they don't know, so later versions can add fields without breaking old pages. A different version tag (`fathom/2`) is refused with a clear message rather than misread. The format lives in `src/snapshot/payload.ts`.

## The transaction

Fathom has no Solana SDK, so the transaction is laid out by hand in `src/solana/memo.ts`: a legacy transaction with one signer (the wallet, which also pays the fee), the SPL Memo program, a recent blockhash and one instruction that names no accounts. It moves no tokens and touches no token account.

The wallet signs **and sends** it through Wallet Standard's `solana:signAndSendTransaction`, so Phantom, Solflare and Backpack show the whole transaction before the user approves. The RPC proxy never sends anything. It gained two read-only calls for snapshots: `getLatestBlockhash` and `getSignatureStatuses` (at most four signatures a call). The app then polls for confirmation for up to a minute. If that runs out, the page still links the signature, and the verify page finds the transaction once it lands.

What it costs and how big it gets, measured on mainnet with `simulateTransaction`:

| Memo                        | Transaction | Compute units                       |
| --------------------------- | ----------- | ----------------------------------- |
| 183 bytes (a real snapshot) | 353 bytes   | 65,986                              |
| 280 bytes                   | 450 bytes   | 99,928                              |
| 400 bytes                   | 570 bytes   | 141,900                             |
| 560 bytes                   | 730 bytes   | 197,950 (just under the 200k limit) |

The Memo program spends about 350 compute units a byte checking the text is UTF-8, so memos are capped at 400 bytes. That leaves headroom under the default budget without asking the wallet for more. The longest possible snapshot is under 300 bytes. The fee is the base 5,000 lamports (0.000005 SOL).

The transaction bytes were checked against a real node before any UI was built:

- devnet `simulateTransaction` with signature verification: the signed transaction deserializes and passes signature checks, and only fails on the fee (`InvalidAccountForFee`, the throwaway key had no SOL). With one bit of the signature flipped it fails with `SignatureFailure`.
- mainnet `simulateTransaction` with a funded fee payer: the Memo program runs and logs `Memo (len 183): "fathom/1 …"`.

## What the verify page checks

The chain proves **who** wrote the memo (the signer) and **when** (the block time, which can't be backdated). It doesn't prove the numbers came from Fathom: anyone can type `fathom/1 …` by hand. So the page checks what it can against independent data and says plainly what it can't (`src/snapshot/check.ts`):

| Check      | How                                                                                                                                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Recorded   | The transaction exists, succeeded, and carries a Fathom memo from the Memo program. Failed transactions and other programs' instructions are refused.                                                                             |
| Timing     | The block time against the memo's `t`. Up to 15 minutes later is on time. Much later is flagged as possibly stale. A `t` more than 2 minutes _after_ the block is flagged: a wrong clock or a hand-made memo.                     |
| Price      | The memo's price against CoinGecko's 15-minute candles from an hour before to an hour after `t`. Within 5% of their low–high range is a match. Further out, the page gives the gap and says to treat the other numbers with care. |
| Since then | Today's price and the change, the high and low since (hourly candles for up to 1,000 hours, daily after that), whether the price has been back above the holders' avg entry, and which of the walls it reached.                   |
| The limit  | The holders' avg entry and walls are Fathom's estimate at the time. The chain proves they were published then by this wallet, not that they weren't edited before signing. The page links today's avg entry to compare.           |

The checks cost at most three CoinGecko calls (candles around the snapshot, candles since, today's token). Each is optional: if one fails, its check says it couldn't run and the snapshot still shows.

## Privacy

The position (`you=`) is off by default. The panel only offers it to a connected wallet that holds the token, says that it will be public, and shows the exact memo before saving. A pasted, read-only address can't save a snapshot, because it can't sign.

## From the terminal

```bash
pnpm snapshot <mint>                          # print the memo a snapshot of this token would write
pnpm snapshot --verify <signature>            # read one back from mainnet, with the verify page's checks
pnpm snapshot <mint> --devnet                 # write one to devnet with a throwaway key, then read it back
```

`--devnet` keeps its key in `.scratch/devnet-key.json` (ignored by git). The devnet RPC faucet now answers `410`, so fund that address once at [faucet.solana.com](https://faucet.solana.com).

## The receipt and your other snapshots (Day 9)

The verify page opens with a receipt: a "Recorded on Solana" stamp (amber when the timing or the price check failed), the slot, block time, signer and signature, and the memo set like code. Each check has a status light. Below it, **your snapshots of this token** come from one `getSignaturesForAddress` call on the chosen wallet (or the signer, when none is chosen). Nodes return each transaction's memo with its signature, so Fathom filters those to successful `fathom/1` memos for the same mint without reading any transactions.

Every token view and verify page can also draw a **share card**: a 1200×630 PNG drawn on a canvas in the browser, offered as a download, with a post-to-X link carrying the text and the page's link.
