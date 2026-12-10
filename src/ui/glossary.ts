/**
 * Every term Fathom uses, in plain words: a one-line definition for the hover card and a longer
 * one for the /glossary page. One source, so the card and the page never disagree.
 */

export interface Term {
  slug: string;
  term: string;
  /** One sentence, shown when hovering or tapping the term. */
  short: string;
  /** A short paragraph for the glossary page. */
  long: string;
}

export const GLOSSARY: readonly Term[] = [
  {
    slug: 'avg-entry',
    term: 'Avg entry',
    short: 'What holders paid on average for the tokens they hold now, weighted by how many they hold.',
    long: "The supply-weighted average buy price of every position with a known buy price. When the price is below it, the typical token is held at a loss. Fathom builds it from CoinGecko's top holders and top traders, then fills in the rest from the token's trade tape.",
  },
  {
    slug: 'underwater',
    term: 'Underwater',
    short: "The share of the priced supply whose holders paid more than today's price.",
    long: "Counted holder by holder, not from the average: a token can trade above its avg entry and still have many holders underwater. The first number is a share of the supply with a known buy price; the smaller one under it is a floor on all supply, since the rest isn't priced.",
  },
  {
    slug: 'breakeven-wall',
    term: 'Breakeven wall',
    short: "A price above today's where a cluster of underwater holders would get their money back.",
    long: "Holders who are down tend to sell as soon as they are made whole, so these levels often act as resistance. A wall's price is the average buy price inside the cluster; its strength is its size against the biggest wall.",
  },
  {
    slug: 'coverage',
    term: 'Coverage',
    short: 'How much of the supply has a known buy price.',
    long: 'Pools, exchanges and wallets that got their tokens before CoinGecko indexed the token have no buy price. Good coverage is 25% of supply or more, partial is 8% or more, and below that the numbers lean on a sliver of holders.',
  },
  {
    slug: 'confidence',
    term: 'Confidence',
    short: 'Good, partial or low: how far to trust the avg entry, from the coverage behind it.',
    long: 'Set by the coverage: good from 25% of supply with a known buy price, partial from 8%, low below that. Low-confidence tokens sink to the bottom of the Underwater Board.',
  },
  {
    slug: 'where-you-stand',
    term: 'Where you stand',
    short: 'Your average buy price against everyone else holding the token.',
    long: '"You bought lower than 68%" means 68% of the priced supply held by others paid more than you. Fathom reads only the public address, from a connected or pasted wallet, and finds your average from CoinGecko, the trade tape or your own transactions.',
  },
  {
    slug: 'cheapest-exit',
    term: 'Cheapest exit',
    short: 'The pool, or split across pools, that pays the most for a sell of the size you pick.',
    long: 'Each pool is quoted from its reserves on CoinGecko as a constant-product pool, with its fee taken off. Aggregators can also route through private market makers, so use this to see where the depth is, then check the final quote in your wallet.',
  },
  {
    slug: 'all-in-cost',
    term: 'All in',
    short: 'Fee plus price impact plus how far the pool trades from the market: what a trade really costs.',
    long: 'The gap between what the trade pays and its value at the market price. A pool already trading above the market can make a small sell cost less than its fee.',
  },
  {
    slug: 'price-impact',
    term: 'Price impact',
    short: "How much the trade itself moves the pool's price against you.",
    long: 'Bigger trades against thinner pools move the price more. "Takes before 2% impact" is the size a pool can absorb before the impact alone reaches 2%.',
  },
  {
    slug: 'what-if',
    term: 'What if',
    short: 'Drag a price on the chart to see who would be back to even there.',
    long: 'The what-if line recounts the underwater share, the walls crossed on the way and your own position at any price you drag to. It is arithmetic on the holders Fathom priced today, not a forecast.',
  },
  {
    slug: 'snapshot',
    term: 'Snapshot',
    short: "A token's avg entry and walls at one moment, written into a Solana memo you sign.",
    long: 'The chain proves when it was written and by which wallet, and it cannot be backdated. It cannot prove the numbers were not edited before signing, so the verify page checks the price against CoinGecko at that time.',
  },
  {
    slug: 'quick-read',
    term: 'Quick read',
    short: "The board's lighter read: the latest 500 trades instead of 2,500, and no chart.",
    long: 'Each trending token on the board gets the same engine on a smaller budget, about 8 CoinGecko calls instead of 29. Checked against the full read, the underwater share lands within a few points for most tokens. Every row opens the full read.',
  },
];

const BY_SLUG = new Map(GLOSSARY.map((t) => [t.slug, t]));

/** The term for a slug; throws on a typo so a broken link fails the tests, not the page. */
export function term(slug: string): Term {
  const t = BY_SLUG.get(slug);
  if (!t) throw new Error(`No glossary term "${slug}"`);
  return t;
}

export const GLOSSARY_PATH = '/glossary';

export function isGlossaryPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === GLOSSARY_PATH;
}
