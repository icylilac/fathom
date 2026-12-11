/**
 * What the page chip says in each state, kept apart from the DOM so it can be tested. The chip
 * starts folded (one line) and unfolds into the full readout on click.
 */
import { failureText, type ReadResponse } from './messages.ts';
import { fathomUrl, readoutLines } from './readout.ts';
import { tone } from '../../src/ui/tone.ts';

export type ChipState = { kind: 'loading' } | { kind: 'done'; response: ReadResponse };

export interface ChipView {
  /** The folded line. */
  title: string;
  lines: string[];
  /** Colours the folded line: mint above avg entry, rose below. */
  tone: 'up' | 'down' | 'flat' | null;
  /** Where "Open in Fathom" goes, when there's a token to open. */
  href: string | null;
  busy: boolean;
}

export function chipView(state: ChipState): ChipView {
  if (state.kind === 'loading') return { title: 'Fathom · reading holders…', lines: [], tone: null, href: null, busy: true };
  const res = state.response;
  if (!res.ok) return { title: 'Fathom', lines: [failureText(res.status)], tone: null, href: null, busy: false };
  const r = res.readout;
  const { lines } = readoutLines(r);
  const title =
    r.gap === null
      ? `Fathom · $${r.symbol}`
      : `Fathom · $${r.symbol} ${Math.abs(r.gap) < 0.005 ? 'at avg entry' : `${r.gap > 0 ? '▲' : '▼'} ${Math.round(Math.abs(r.gap) * 100)}% vs avg entry`}`;
  return { title, lines, tone: tone(r.gap), href: fathomUrl(r.mint), busy: false };
}
