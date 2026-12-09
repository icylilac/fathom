/**
 * The product says "avg entry" and "Underwater Board" now. Code names (waterline.ts,
 * waterlineUsd), the memo's wl= field and the ?view=waterline link stay, so this checks the
 * words people read: string literals and JSX text in the UI.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = join(import.meta.dirname, '.');
const files = readdirSync(DIR).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'));

/** Quoted strings, template text and JSX text between tags, without comments. */
function visibleText(src: string): string[] {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const strings = [...code.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? '');
  const jsx = [...code.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)].map((m) => m[1]!);
  return [...strings, ...jsx];
}

describe('visible wording', () => {
  it('finds the UI files', () => {
    expect(files).toContain('TokenView.tsx');
    expect(files).toContain('BoardView.tsx');
  });

  it.each(files)('%s never says waterline to the reader', (f) => {
    const words = visibleText(readFileSync(join(DIR, f), 'utf8'))
      // The link parameter is part of shared URLs and stays as it is.
      .map((t) => t.replace(/\$\{[^}]*\}/g, '').replace(/view(=|: )'?waterline'?/g, ''))
      // Bare identifiers and class names are code, not words.
      .filter((t) => /waterline/i.test(t) && !/^[\w.-]+$/.test(t.trim()));
    expect(words).toEqual([]);
  });
});
