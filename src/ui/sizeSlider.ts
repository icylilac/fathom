/**
 * The exit panel's size slider: a log track from $10 to $1m (further when your position is
 * bigger), so $50 and $50k are equally easy to reach. Pure, so the mapping is tested.
 */

export const SLIDER_STEPS = 1000;
export const MIN_SIZE_USD = 10;
export const MAX_SIZE_USD = 1_000_000;

/** The slider's top: $1m, or your position rounded up when it is bigger. */
export function sliderMax(positionUsd: number | null): number {
  return positionUsd !== null && positionUsd > MAX_SIZE_USD ? 10 ** Math.ceil(Math.log10(positionUsd)) : MAX_SIZE_USD;
}

/** Track position (0–SLIDER_STEPS) to a size in USD, rounded to two significant digits so it reads cleanly. */
export function sliderToSize(step: number, max = MAX_SIZE_USD): number {
  const t = Math.min(1, Math.max(0, step / SLIDER_STEPS));
  const raw = MIN_SIZE_USD * (max / MIN_SIZE_USD) ** t;
  return Number(raw.toPrecision(2));
}

/** A size in USD to its track position. */
export function sizeToSlider(sizeUsd: number, max = MAX_SIZE_USD): number {
  const v = Math.min(max, Math.max(MIN_SIZE_USD, sizeUsd));
  return Math.round((Math.log(v / MIN_SIZE_USD) / Math.log(max / MIN_SIZE_USD)) * SLIDER_STEPS);
}

/**
 * The size for a track position, pulled onto a marked size (a preset or your position) when the
 * thumb is within `within` steps of it, so the round numbers are easy to land on.
 */
export function snapSize(step: number, marks: readonly number[], max = MAX_SIZE_USD, within = 12): number {
  let best: number | null = null;
  let bestDist = within + 1;
  for (const m of marks) {
    const d = Math.abs(sizeToSlider(m, max) - step);
    if (d < bestDist) {
      best = m;
      bestDist = d;
    }
  }
  return best ?? sliderToSize(step, max);
}

/** "12% of your position", or null without one. */
export function shareOfPosition(sizeUsd: number, positionUsd: number | null): number | null {
  return positionUsd !== null && positionUsd > 0 ? Math.min(1, sizeUsd / positionUsd) : null;
}
