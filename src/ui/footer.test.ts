import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COINGECKO_URL, withCoinGeckoLink } from './coingeckoCredit.tsx';
import { Footer } from './Footer.tsx';

describe('CoinGecko attribution in the footer', () => {
  it('links every "CoinGecko API" credit to CoinGecko', () => {
    const html = renderToStaticMarkup(createElement(Footer, null, 'Data by CoinGecko API · Recorded on Solana'));
    expect(html).toContain(`<a href="${COINGECKO_URL}" target="_blank" rel="noreferrer">CoinGecko API</a>`);
    expect(html).toContain('Data by ');
    expect(html).toContain(' · Recorded on Solana');
  });

  it('leaves text without a credit unchanged', () => {
    expect(withCoinGeckoLink('Recorded on Solana')).toEqual(['Recorded on Solana']);
  });
});
