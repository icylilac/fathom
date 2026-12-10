/**
 * A word with a definition behind it: dotted underline, and the glossary's one-liner in a card on
 * hover, focus or tap, with a link to the full entry. Plain CSS, so it works in tables too.
 */
import { useId, type ReactNode } from 'react';
import { GLOSSARY_PATH, term } from './glossary.ts';

export function Term({ slug, children }: { slug: string; children?: ReactNode }) {
  const t = term(slug);
  const id = useId();
  return (
    <span className="term">
      <span className="term-word" tabIndex={0} aria-describedby={id}>
        {children ?? t.term}
      </span>
      <span className="term-card" role="tooltip" id={id}>
        {t.short} <a href={`${GLOSSARY_PATH}#${t.slug}`}>More</a>
      </span>
    </span>
  );
}
