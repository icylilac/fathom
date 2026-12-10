/** /glossary: every term Fathom uses, in plain words, each with its own anchor so a term card can link to it. */
import { useEffect } from 'react';
import { GLOSSARY } from './glossary.ts';

export function GlossaryView() {
  useEffect(() => {
    const before = document.title;
    document.title = 'Glossary · Fathom';
    // Arriving from a term card: bring that entry into view once it's rendered.
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
    return () => {
      document.title = before;
    };
  }, []);

  return (
    <section className="glossary">
      <header className="board-head">
        <h1>Glossary</h1>
        <p>The words Fathom uses, in plain terms. Every number on the site comes from CoinGecko&apos;s onchain data or Solana itself.</p>
      </header>
      <nav className="glossary-index" aria-label="Terms">
        {GLOSSARY.map((t) => (
          <a key={t.slug} href={`#${t.slug}`}>
            {t.term}
          </a>
        ))}
      </nav>
      <dl className="glossary-list">
        {GLOSSARY.map((t) => (
          <div key={t.slug} id={t.slug} className="glossary-entry">
            <dt>{t.term}</dt>
            <dd>
              <strong>{t.short}</strong> {t.long}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
