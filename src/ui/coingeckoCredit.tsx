/** CoinGecko's attribution guide asks for a link back wherever its data is credited. */
export const COINGECKO_URL = 'https://www.coingecko.com/en/api';

/** The footer's credit line, with every "CoinGecko API" turned into a link to CoinGecko. */
export function withCoinGeckoLink(text: string) {
  return text.split('CoinGecko API').flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <a key={i} href={COINGECKO_URL} target="_blank" rel="noreferrer">
            CoinGecko API
          </a>,
          part,
        ],
  );
}
