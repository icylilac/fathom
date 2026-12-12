/** Listens for the keyboard shortcuts on every page, shows their list on "?", and opens the search palette. */

/** Other parts of the page (the top bar's search button) open the palette with this event. */
export const OPEN_PALETTE = 'fathom:palette';
import { useEffect, useRef, useState } from 'react';
import { Palette } from './Palette.tsx';
import { createKeymap, SHORTCUTS } from './shortcuts.ts';

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

export function Shortcuts() {
  const [help, setHelp] = useState(false);
  const [palette, setPalette] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const press = createKeymap();
    function onKey(e: KeyboardEvent) {
      const action = press({
        key: e.key,
        inField: typing(e.target),
        modified: e.ctrlKey || e.metaKey || e.altKey,
        command: (e.ctrlKey || e.metaKey) && !e.altKey,
        at: e.timeStamp,
      });
      if (!action) return;
      if (action.kind === 'close') return setHelp(false);
      e.preventDefault();
      if (action.kind === 'help') setHelp(true);
      else if (action.kind === 'go') window.location.assign(action.path);
      else if (action.kind === 'palette') setPalette((p) => !p);
      else {
        // "/" goes to the page's own search box if it has one, else opens the palette.
        const field = document.getElementById('mint');
        if (field) field.focus();
        else setPalette(true);
      }
    }
    const onOpen = () => setPalette(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_PALETTE, onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(OPEN_PALETTE, onOpen);
    };
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (help && !d.open) d.showModal();
    if (!help && d.open) d.close();
  }, [help]);

  return (
    <>
      <Palette open={palette} onClose={() => setPalette(false)} />
      <dialog ref={dialog} className="shortcuts" aria-labelledby="shortcuts-title" onClose={() => setHelp(false)}>
        <h2 id="shortcuts-title">Keyboard shortcuts</h2>
        <dl>
          {SHORTCUTS.map((s) => (
            <div key={s.keys}>
              <dt>
                {s.keys.split(' ').map((k) => (
                  <kbd key={k}>{k}</kbd>
                ))}
              </dt>
              <dd>{s.does}</dd>
            </div>
          ))}
        </dl>
        <form method="dialog">
          <button type="submit">Close</button>
        </form>
      </dialog>
    </>
  );
}
