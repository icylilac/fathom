/** The line at the bottom of every page: where the data comes from, and the glossary. */
import { GLOSSARY_PATH } from './glossary.ts';

export function Footer({ children }: { children: string }) {
  return (
    <footer>
      {children} · <a href={GLOSSARY_PATH}>Glossary</a>
    </footer>
  );
}
