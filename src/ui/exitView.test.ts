import { describe, expect, it } from 'vitest';
import pools from '../cg/__fixtures__/pools.json';
import { parsePools } from '../cg/parse.ts';
import { planExit } from '../exit/plan.ts';
import { afterCosts, costCurve, excludedSummary, exitHeadline, exitNotes, parseSize, positionSizeUsd, sizeLabel, splitWorthIt } from './exitView.ts';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const list = parsePools(pools, BONK);
const PRICE = 0.00000177;

describe('parseSize', () => {
  it('reads plain, dollar, comma and k/m sizes', () => {
    expect(parseSize('2500')).toBe(2500);
    expect(parseSize('$2,500')).toBe(2500);
    expect(parseSize('10k')).toBe(10_000);
    expect(parseSize('1.5M')).toBe(1_500_000);
    expect(parseSize(' $ 250.5 ')).toBe(250.5);
  });

  it('refuses anything else', () => {
    expect(parseSize('')).toBeNull();
    expect(parseSize('0')).toBeNull();
    expect(parseSize('-5')).toBeNull();
    expect(parseSize('ten')).toBeNull();
    expect(parseSize('5b')).toBeNull();
  });
});

describe('sizeLabel', () => {
  it('shortens thousands and millions', () => {
    expect(sizeLabel(100)).toBe('$100');
    expect(sizeLabel(1_000)).toBe('$1k');
    expect(sizeLabel(2_500)).toBe('$2.5k');
    expect(sizeLabel(1_250_000)).toBe('$1.3m');
  });
});

describe('positionSizeUsd', () => {
  it('values a balance at the market price', () => {
    expect(positionSizeUsd(1_000_000, 0.002)).toBe(2_000);
  });

  it('has no size without a balance or price, or for dust', () => {
    expect(positionSizeUsd(0, 1)).toBeNull();
    expect(positionSizeUsd(null, 1)).toBeNull();
    expect(positionSizeUsd(100, null)).toBeNull();
    expect(positionSizeUsd(1, 0.5)).toBeNull();
  });
});

describe('the panel text', () => {
  it('names the cheapest pool and what you get', () => {
    const plan = planExit(list, 'sell', 100, PRICE)!;
    expect(exitHeadline(plan, 'Bonk')).toMatch(
      /^Selling \$100 of Bonk: .+ is cheapest, and you get about \$\d+\.\d+ \([+−]0\.\d\d% against the market price\)\.$/,
    );
    expect(exitHeadline(planExit(list, 'buy', 100, PRICE)!, 'Bonk')).toMatch(/^Buying \$100 of Bonk: .+worth of Bonk/);
  });

  it('says so when nothing trades directly', () => {
    const plan = planExit(
      list.filter((p) => p.pair.symbol !== 'SOL' && p.pair.symbol !== 'USDC'),
      'sell',
      100,
      PRICE,
    )!;
    expect(exitHeadline(plan, 'Bonk')).toBe('No pool trades Bonk directly against SOL or a stablecoin.');
  });

  it('shows a split only when it saves real money', () => {
    expect(splitWorthIt(planExit(list, 'sell', 10_000, PRICE)!)).toBe(true);
    expect(splitWorthIt(planExit(list.slice(0, 1), 'sell', 10_000, PRICE)!)).toBe(false);
  });

  it('counts why pools were left out', () => {
    const plan = planExit(list, 'sell', 100, PRICE)!;
    expect(excludedSummary(plan.excluded)).toBe('5 paired with another token');
  });

  it('explains the model, assumed fees, left-out pools, SOL and aggregators', () => {
    const notes = exitNotes(planExit(list, 'sell', 100, PRICE)!);
    expect(notes).toHaveLength(5);
    expect(notes[0]).toMatch(/constant-product/);
    expect(notes[1]).toMatch(/usual fee/);
    expect(notes[2]).toMatch(/5 paired with another token/);
    expect(notes[3]).toMatch(/SOL is valued/);
    expect(notes[4]).toMatch(/Jupiter/);
  });
});

describe('afterCosts', () => {
  const plan = planExit(list, 'sell', 1_000, PRICE)!;

  it('measures the exit against what the wallet paid', () => {
    const a = afterCosts(plan, PRICE * 2)!;
    expect(a.tokens).toBeCloseTo(1_000 / PRICE, 0);
    expect(a.costBasisUsd).toBeCloseTo(2_000, 6);
    expect(a.realizedUsd).toBeCloseTo(a.outUsd - 2_000, 6);
    expect(a.realizedUsd).toBeLessThan(-1_000);
  });

  it('puts the breakeven above the average by the exit cost', () => {
    const a = afterCosts(plan, PRICE)!;
    expect(a.breakevenUsd).toBeGreaterThan(PRICE);
    expect(a.breakevenUsd).toBeCloseTo(PRICE / (a.outUsd / 1_000), 15);
  });

  it('has nothing to say about buys, or without a basis', () => {
    expect(afterCosts(planExit(list, 'buy', 1_000, PRICE)!, PRICE)).toBeNull();
    expect(afterCosts(plan, null)).toBeNull();
  });
});

describe('costCurve', () => {
  it('rises with size, from cheap small trades to costly big ones', () => {
    const curve = costCurve(list, 'sell', PRICE, 10, 1_000_000, 12);
    expect(curve.length).toBeGreaterThan(6);
    expect(curve[0]!.sizeUsd).toBeCloseTo(10);
    expect(curve.at(-1)!.cost).toBeGreaterThan(curve[0]!.cost);
    for (let i = 1; i < curve.length; i++) expect(curve[i]!.sizeUsd).toBeGreaterThan(curve[i - 1]!.sizeUsd);
  });

  it('is empty without pools', () => {
    expect(costCurve([], 'sell', PRICE, 10, 1000)).toEqual([]);
  });
});
