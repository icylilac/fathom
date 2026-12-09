/** A signed ratio as text with its arrow and colour: "▲ +12%" in mint, "▼ −30%" in rose. */
import { signedPct } from './format.ts';
import { toneClass, withArrow } from './tone.ts';

export function Change({ ratio }: { ratio: number | null | undefined }) {
  return <span className={toneClass(ratio)}>{withArrow(signedPct(ratio), ratio)}</span>;
}
