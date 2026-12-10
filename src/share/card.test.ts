import { describe, expect, it } from 'vitest';
import { cardFileName, fitTitle, postText, tweetUrl } from './card.ts';

describe('share card words', () => {
  it('cuts long names to one line', () => {
    expect(fitTitle('USELESS COIN')).toBe('USELESS COIN');
    expect(fitTitle('A really very long token name indeed', 12)).toBe('A really ve…');
  });

  it('builds the post text and the X intent link', () => {
    const text = postText('USELESS', '53%', '$0.106');
    expect(text).toBe("$USELESS: 53% of priced supply underwater, holders' avg entry $0.106. Where do you stand? via Fathom");
    const url = new URL(tweetUrl(text, 'https://fathomsolana.xyz/?mint=x'));
    expect(url.origin + url.pathname).toBe('https://x.com/intent/post');
    expect(url.searchParams.get('text')).toBe(text);
    expect(url.searchParams.get('url')).toBe('https://fathomsolana.xyz/?mint=x');
  });

  it('names the file after the token and the day', () => {
    expect(cardFileName('USE LESS!', Date.UTC(2026, 11, 11))).toBe('fathom-useless-2026-12-11.png');
    expect(cardFileName('🙂', 0)).toBe('fathom-token-1970-01-01.png');
  });
});
