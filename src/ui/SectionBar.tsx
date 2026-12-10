/** The jump bar under the token header: one link per section, the one in view lit up. Sticks under the top bar. */
import { useEffect, useState } from 'react';
import { activeSection, TOKEN_SECTIONS } from './tokenSections.ts';

/** How far below the top of the window a section counts as "in view": under the top bar and this bar. */
const OFFSET = 140;

export function SectionBar() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const tops = TOKEN_SECTIONS.map((s) => document.getElementById(s.id)?.getBoundingClientRect().top ?? null);
        setActive(activeSection(tops, OFFSET));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <nav className="section-bar" aria-label="On this page">
      {TOKEN_SECTIONS.map((s, i) => (
        <a key={s.id} href={`#${s.id}`} aria-current={i === active ? 'location' : undefined}>
          {s.label}
        </a>
      ))}
    </nav>
  );
}
