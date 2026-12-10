import { describe, expect, it } from 'vitest';
import { GLOSSARY, isGlossaryPath, term } from './glossary.ts';

describe('glossary', () => {
  it('has unique slugs and every term defined twice: short and long', () => {
    expect(new Set(GLOSSARY.map((t) => t.slug)).size).toBe(GLOSSARY.length);
    for (const t of GLOSSARY) {
      expect(t.short.length).toBeGreaterThan(20);
      expect(t.short.length).toBeLessThan(140);
      expect(t.long.length).toBeGreaterThan(t.short.length);
      expect(t.short.endsWith('.')).toBe(true);
    }
  });

  it('finds a term by slug and refuses a typo', () => {
    expect(term('avg-entry').term).toBe('Avg entry');
    expect(() => term('avg-entri')).toThrow();
  });

  it('recognises the glossary page', () => {
    expect(isGlossaryPath('/glossary')).toBe(true);
    expect(isGlossaryPath('/glossary/')).toBe(true);
    expect(isGlossaryPath('/board')).toBe(false);
  });
});
