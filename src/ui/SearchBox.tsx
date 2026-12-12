/**
 * The token search: type a name, a $ticker or paste an address (or a Solscan link), pick from the
 * list with the mouse or the arrow keys, and the token opens. Before anything is typed the list
 * offers recent tokens. Built as an ARIA combobox, so screen readers follow the active option.
 */
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { listModel, moveActive, shortMint, type Option } from '../search/options.ts';
import { classify } from '../search/query.ts';
import { recentStore, useRecent } from '../search/useRecent.ts';
import { useSearch } from '../search/useSearch.ts';
import { Change } from './Change.tsx';
import { usd, usdShort } from './format.ts';
import { openToken } from './openToken.ts';
import { TokenIcon } from './TokenIcon.tsx';

export interface SearchBoxProps {
  /** The input's id; the "/" shortcut focuses `#mint`. */
  id?: string;
  autoFocus?: boolean;
  /** Bigger, for the home page hero. */
  size?: 'hero' | 'compact';
  placeholder?: string;
  /** Called after a token is picked, before the page moves (the palette closes itself here). */
  onPicked?: () => void;
}

export function SearchBox({ id = 'mint', autoFocus, size = 'compact', placeholder = 'Search a token by name, $ticker or address', onPicked }: SearchBoxProps) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const state = useSearch(text);
  const recent = useRecent();
  const model = listModel(state, recent);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const showList = open && (model.options.length > 0 || model.note !== null);
  const current = active >= 0 && active < model.options.length ? active : -1;

  function pick(o: Option) {
    onPicked?.();
    setOpen(false);
    openToken(o);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive(moveActive(current, model.options.length, e.key));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // Enter with nothing highlighted opens the pasted address, or the top hit once the search has answered.
      const chosen = current >= 0 ? model.options[current] : state.status === 'address' || state.status === 'ready' ? model.options[0] : undefined;
      if (chosen) pick(chosen);
    } else if (e.key === 'Escape') {
      if (open && showList) {
        e.stopPropagation();
        setOpen(false);
      } else if (text) setText('');
    }
  }

  const intent = classify(text);
  return (
    <div className={`searchbox searchbox-${size}`}>
      <span className="searchbox-icon" aria-hidden="true">
        ⌕
      </span>
      <input
        ref={input}
        id={id}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={current >= 0 ? `${listId}-${model.options[current]!.key}` : undefined}
        aria-label="Search a Solana token"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        // A click on an option lands before blur closes the list.
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
      />
      {intent.kind === 'address' && <span className="searchbox-hint num">Enter ↵</span>}
      {showList && (
        <div className="searchbox-pop">
          {model.heading && (
            <div className="searchbox-heading">
              <span>{model.heading}</span>
              {model.heading === 'Recent' && (
                <button type="button" className="link" onMouseDown={(e) => e.preventDefault()} onClick={() => recentStore().clear()}>
                  Clear
                </button>
              )}
            </div>
          )}
          <ul id={listId} role="listbox" aria-label={model.heading ?? 'Results'}>
            {model.options.map((o, i) => (
              <li
                key={o.key}
                id={`${listId}-${o.key}`}
                role="option"
                aria-selected={i === current}
                className="searchbox-option"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
              >
                <TokenIcon image={o.image} symbol={o.symbol} />
                <span className="opt-names">
                  <strong>{o.symbol || o.name}</strong>
                  <small>{o.symbol && o.name && o.name !== o.symbol ? o.name : shortMint(o.mint)}</small>
                </span>
                {o.hit ? (
                  <span className="opt-nums num">
                    <span>{usd(o.hit.priceUsd)}</span>
                    <small>
                      <Change ratio={o.hit.change24h === null ? null : o.hit.change24h / 100} /> · liq {usdShort(o.hit.liquidityUsd)}
                    </small>
                  </span>
                ) : (
                  <span className="opt-nums">
                    <small>{o.kind === 'address' ? 'Open →' : 'Opened before'}</small>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {model.note && (
            <p className="searchbox-note" role="status">
              {model.note}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
