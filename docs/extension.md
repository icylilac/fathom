# The browser extension

Fathom's extension puts the holders' avg entry on the Solana token pages people already use. Open a token and a chip in the bottom-right corner reads, folded:

```
Fathom · $BONK ▼ 26% vs avg entry
```

Click it and it unfolds into the readout: the avg entry and price, how much of the priced supply is underwater, the next breakeven wall above the price, a coverage warning when few holders have a known entry, and **Open in Fathom** for the full token view.

## Where it runs

| Site          | How it finds the token                                                                                                                                                      |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Solscan       | `/token/<mint>`                                                                                                                                                             |
| Birdeye       | `/token/<mint>?chain=solana` or `/solana/token/<mint>`                                                                                                                      |
| pump.fun      | `/coin/<mint>`, and older `/<mint>` links                                                                                                                                   |
| GMGN          | `/sol/token/<mint>`, with or without a referral prefix                                                                                                                      |
| Jupiter       | `/tokens/<mint>`, or the side of `/swap/<a>-<b>` that isn't SOL, USDC or USDT                                                                                               |
| GeckoTerminal | `/solana/pools/<pool>`: the worker asks CoinGecko for the pool's base token                                                                                                 |
| DEX Screener  | its URLs carry a lowercased pair address, so the chip reads the page's explorer links (Solscan, Solana FM, Solana Explorer, Birdeye) and takes the token they point at most |

SOL, USDC and USDT never count as the page's token. Single-page sites change URL without reloading, so the chip checks again every 1.5 s and reads the new token when it changes. The popup has a switch to turn the chip off per site, and **×** hides it on the current page.

## What it reads

The same quick read as the [Underwater Board](board.md): top holders, top traders and five pages of the trade tape, no candles, about 8 CoinGecko calls a token. The extension asks `https://fathomsolana.xyz/api/cg`, the site's own proxy, so it ships no API key, and it never asks for a wallet. The service worker keeps each read for five minutes, and two tabs asking for the same token at once share one request. A failed read is not kept, so the next look tries again.

The chip lives in a closed shadow root, so the site's styles can't change it and it can't change the site.

## Install

`pnpm build` packs the extension into `dist/fathom-extension.zip`, served at [fathomsolana.xyz/fathom-extension.zip](https://fathomsolana.xyz/fathom-extension.zip); [/extension](https://fathomsolana.xyz/extension) has the steps. In Chrome or Edge: unzip it, open `chrome://extensions`, turn on Developer mode, **Load unpacked**, pick the folder.

For development, `pnpm ext:build` builds `extension/dist` on its own: the worker, the chip and the popup as one script each (content scripts can't load modules), the manifest, the popup page and the icons, which `scripts/ext-icons.mjs` draws in code.

## Checked

- Loaded unpacked in Chrome over CDP and opened on a live GeckoTerminal BONK pool and Solscan's BONK page: both chips found the token (the pool through its base token) and showed the read.
- Unit tests cover finding the token on each site, the readout's wording, the worker's read memory and the reader against a fake CoinGecko.

## Not yet

- Firefox (MV3 service workers differ there) and the Chrome Web Store listing.
- A check on the other sites. DEX Screener and pump.fun block headless Chrome with Cloudflare, and Birdeye, Jupiter and GMGN weren't opened, so only GeckoTerminal and Solscan have been seen working; the others rest on their URL tests.
