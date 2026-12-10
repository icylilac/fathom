import { describe, expect, it } from 'vitest';
import type { BoardSummary } from '../board/summary.ts';
import { coverageLabel, filtersActive, headline, NO_FILTERS, passesFilters, poolAge } from './boardView.ts';

const summary = (s: Partial<BoardSummary>): BoardSummary => ({ read: 20, trusted: 17, mostlyUnderwater: 7, medianGap: -0.11, deepest: null, ...s });

describe('headline', () => {
  it('counts the tokens with most holders underwater and gives the typical gap', () => {
    expect(headline(summary({}))).toEqual({
      title: '7 of 17 trending tokens have most of their holders underwater',
      sub: "The typical one trades −11% against its holders' avg entry. 3 more have too little priced supply to count.",
    });
  });

  it('reads well for one, none and an even split', () => {
    expect(headline(summary({ mostlyUnderwater: 1, read: 17 }))!.title).toBe('1 of 17 trending tokens has most of its holders underwater');
    expect(headline(summary({ mostlyUnderwater: 0, read: 18 }))).toEqual({
      title: 'None of 17 trending tokens has most of its holders underwater',
      sub: "The typical one trades −11% against its holders' avg entry. 1 more has too little priced supply to count.",
    });
    expect(headline(summary({ medianGap: 0.001, read: 17 }))!.sub).toBe("The typical one trades right at its holders' avg entry.");
  });

  it('has nothing to say before a trustworthy row is read', () => {
    expect(headline(summary({ trusted: 0 }))).toBeNull();
  });
});

describe('labels', () => {
  it('names coverage plainly', () => {
    expect(coverageLabel('good')).toBe('Good');
    expect(coverageLabel('low')).toBe('Thin');
  });

  it("gives a pool's age in the largest unit that fits", () => {
    const now = Date.parse('2026-12-08T12:00:00Z');
    expect(poolAge(now - 20 * 60_000, now)).toBe('<1h');
    expect(poolAge(now - 5 * 3_600_000, now)).toBe('5h');
    expect(poolAge(now - 3 * 86_400_000, now)).toBe('3d');
    expect(poolAge(now - 200 * 86_400_000, now)).toBe('6mo');
    expect(poolAge(now - 760 * 86_400_000, now)).toBe('2y');
    expect(poolAge(null, now)).toBeNull();
    expect(poolAge(now + 1, now)).toBeNull();
  });
});

describe('passesFilters', () => {
  const NOW = 100 * 86_400_000;
  const row = (o: { ageDays?: number | null; cap?: number | null; fdv?: number | null; wall?: number | null; confidence?: 'good' | 'partial' | 'low' }) => ({
    token: {
      pool: { createdAt: o.ageDays === null ? null : NOW - (o.ageDays ?? 50) * 86_400_000 },
      marketCapUsd: o.cap ?? null,
      fdvUsd: o.fdv ?? null,
    },
    wall: o.wall === undefined || o.wall === null ? null : { distance: o.wall },
    confidence: o.confidence ?? 'good',
  });

  it('lets everything through with no filters', () => {
    expect(passesFilters(row({ ageDays: null }), NO_FILTERS, NOW)).toBe(true);
  });

  it('filters by pool age', () => {
    expect(passesFilters(row({ ageDays: 0.5 }), { ...NO_FILTERS, age: '24h' }, NOW)).toBe(true);
    expect(passesFilters(row({ ageDays: 3 }), { ...NO_FILTERS, age: '24h' }, NOW)).toBe(false);
    expect(passesFilters(row({ ageDays: 3 }), { ...NO_FILTERS, age: '7d' }, NOW)).toBe(true);
    expect(passesFilters(row({ ageDays: 40 }), { ...NO_FILTERS, age: 'older' }, NOW)).toBe(true);
    expect(passesFilters(row({ ageDays: null }), { ...NO_FILTERS, age: 'older' }, NOW)).toBe(false);
  });

  it('filters by market cap, falling back to the FDV', () => {
    expect(passesFilters(row({ cap: 5e5 }), { ...NO_FILTERS, cap: 'micro' }, NOW)).toBe(true);
    expect(passesFilters(row({ fdv: 5e6 }), { ...NO_FILTERS, cap: 'small' }, NOW)).toBe(true);
    expect(passesFilters(row({ cap: 5e6 }), { ...NO_FILTERS, cap: 'large' }, NOW)).toBe(false);
    expect(passesFilters(row({}), { ...NO_FILTERS, cap: 'mid' }, NOW)).toBe(false);
  });

  it('keeps tokens near a wall, and good coverage only', () => {
    expect(passesFilters(row({ wall: 0.1 }), { ...NO_FILTERS, nearWall: true }, NOW)).toBe(true);
    expect(passesFilters(row({ wall: 0.5 }), { ...NO_FILTERS, nearWall: true }, NOW)).toBe(false);
    expect(passesFilters(row({}), { ...NO_FILTERS, nearWall: true }, NOW)).toBe(false);
    expect(passesFilters(row({ confidence: 'partial' }), { ...NO_FILTERS, goodOnly: true }, NOW)).toBe(false);
  });

  it('counts the filters in use', () => {
    expect(filtersActive(NO_FILTERS)).toBe(0);
    expect(filtersActive({ age: '24h', cap: 'micro', nearWall: true, goodOnly: false })).toBe(3);
  });
});
