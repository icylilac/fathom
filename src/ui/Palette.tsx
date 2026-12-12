/** The search palette: Ctrl K / ⌘ K (or the search button in the top bar) opens the token search over any page. */
import { useEffect, useRef } from 'react';
import { SearchBox } from './SearchBox.tsx';

export function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="palette"
      aria-label="Search a token"
      onClose={onClose}
      // A click on the backdrop (the dialog itself, outside its panel) closes it.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <div className="palette-panel">
          <SearchBox id="palette-search" autoFocus size="hero" onPicked={onClose} />
          <p className="palette-foot">
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close
          </p>
        </div>
      )}
    </dialog>
  );
}
