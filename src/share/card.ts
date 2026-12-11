/**
 * The share card: a 1200×630 PNG drawn in the browser from what's on screen, plus a post-to-X
 * link. No server: the image is a canvas, and X gets the text and the link. The words and
 * numbers are worked out here, purely, so they're tested; drawing is in draw.ts.
 */

export const CARD_W = 1200;
export const CARD_H = 630;

export interface CardStat {
  label: string;
  value: string;
  /** Colour hint for the value. */
  tone?: 'up' | 'down' | null;
}

export interface CardModel {
  eyebrow: string;
  title: string;
  symbol: string;
  price: string;
  stats: CardStat[];
  /** One plain sentence under the stats. */
  line: string;
  url: string;
}

/** Keeps the title on one line of the card: long token names are cut with an ellipsis. */
export function fitTitle(name: string, max = 22): string {
  const t = name.trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** The post-to-X link: the text and the link, through X's web intent. */
export function tweetUrl(text: string, url: string): string {
  return `https://x.com/intent/post?${new URLSearchParams({ text, url })}`;
}

/** The post text: "$USELESS: 53% of holders underwater, avg entry $0.106. Where do you stand?" */
export function postText(symbol: string, underwater: string, avgEntry: string): string {
  return `$${symbol}: ${underwater} of priced supply underwater, holders' avg entry ${avgEntry}. Where do you stand? via Fathom`;
}

/** A file name for the PNG: "fathom-useless-2026-12-11.png". */
export function cardFileName(symbol: string, at: number): string {
  const s = symbol.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'token';
  return `fathom-${s}-${new Date(at).toISOString().slice(0, 10)}.png`;
}
