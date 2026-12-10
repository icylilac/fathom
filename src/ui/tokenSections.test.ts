import { describe, expect, it } from 'vitest';
import { activeSection, TOKEN_SECTIONS } from './tokenSections.ts';

describe('token sections', () => {
  it('have unique ids', () => {
    expect(new Set(TOKEN_SECTIONS.map((s) => s.id)).size).toBe(TOKEN_SECTIONS.length);
  });

  it('light up the last section scrolled past the offset', () => {
    expect(activeSection([20, 600, 1200], 120)).toBe(0);
    expect(activeSection([-900, 100, 700], 120)).toBe(1);
    expect(activeSection([-900, -300, 80], 120)).toBe(2);
    // A section that isn't on the page (no wallet, no walls) is skipped.
    expect(activeSection([-900, null, 80], 120)).toBe(2);
  });
});
