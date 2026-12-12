/** Opens a token's view and remembers it as recent, from the search box, the palette and the home page. */
import { recentStore } from '../search/useRecent.ts';
import type { Option } from '../search/options.ts';
import { tokenHref } from './tokenUrl.ts';

export function openToken(o: Pick<Option, 'mint' | 'symbol' | 'name' | 'image'>) {
  recentStore().note({ mint: o.mint, symbol: o.symbol, name: o.name, image: o.image });
  window.location.assign(tokenHref(o.mint));
}
