/**
 * Gain or loss, at a glance: mint with ▲ for up, rose with ▼ for down, nothing for flat or
 * unknown. Pure, so every place that shows a change picks the same colour and arrow.
 */

export type Tone = 'up' | 'down' | 'flat';

/** Below this, a change reads as flat: "+0%" shouldn't get an arrow. */
const EPSILON = 0.0005;

/** The direction of a signed change, or null when there is no number. */
export function tone(change: number | null | undefined, epsilon = EPSILON): Tone | null {
  if (change === null || change === undefined || !Number.isFinite(change)) return null;
  if (change > epsilon) return 'up';
  if (change < -epsilon) return 'down';
  return 'flat';
}

export function arrow(t: Tone | null): string {
  return t === 'up' ? '▲' : t === 'down' ? '▼' : '';
}

/** The class for a change: "up", "down" or "flat", with "num" so it lines up with other figures. */
export function toneClass(change: number | null | undefined, epsilon = EPSILON): string {
  const t = tone(change, epsilon);
  return t ? `num ${t}` : 'num';
}

/** A formatted change with its arrow in front: "▲ +12%", "▼ −4.1%", or the text alone when flat. */
export function withArrow(text: string, change: number | null | undefined, epsilon = EPSILON): string {
  const a = arrow(tone(change, epsilon));
  return a ? `${a} ${text}` : text;
}
