import { describe, expect, it } from 'vitest';
import { currentItem, NAV } from './topNav.ts';

describe('top bar sections', () => {
  it('lists the five sections in order', () => {
    expect(NAV.map((n) => n.label)).toEqual(['Check', 'Underwater Board', 'Watchlist', 'Portfolio', 'Verify']);
  });

  it('gives the board a short label for phones', () => {
    expect(NAV.find((n) => n.href === '/board')?.short).toBe('Board');
  });

  it('keeps the board at /board', () => {
    expect(NAV.find((n) => n.label === 'Underwater Board')?.href).toBe('/board');
  });

  it('lights up Check for the home page and the token view', () => {
    expect(currentItem('home')).toBe('Check');
    expect(currentItem('token')).toBe('Check');
    expect(currentItem('board')).toBe('Underwater Board');
    expect(currentItem('verify')).toBe('Verify');
  });

  it('links every section', () => {
    expect(NAV.filter((n) => n.href === null)).toEqual([]);
    expect(currentItem('portfolio')).toBe('Portfolio');
  });

  it('links the watchlist', () => {
    expect(currentItem('watchlist')).toBe('Watchlist');
    expect(NAV.find((n) => n.label === 'Watchlist')?.href).toBe('/watchlist');
  });
});
