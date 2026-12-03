/**
 * Minimal scales for the SVG chart. Price uses a log axis when the range spans more than 3×,
 * which is most long-tail tokens over 30 days; otherwise linear reads better.
 */

export interface Scale {
  (v: number): number;
  invert(px: number): number;
  ticks(count?: number): number[];
  log: boolean;
}

export function linearScale([d0, d1]: [number, number], [r0, r1]: [number, number]): Scale {
  const span = d1 - d0 || 1;
  const f = ((v: number) => r0 + ((v - d0) / span) * (r1 - r0)) as Scale;
  f.invert = (px) => d0 + ((px - r0) / (r1 - r0 || 1)) * span;
  f.ticks = (count = 5) => niceTicks(d0, d1, count);
  f.log = false;
  return f;
}

export function logScale([d0, d1]: [number, number], [r0, r1]: [number, number]): Scale {
  const l0 = Math.log10(d0);
  const span = Math.log10(d1) - l0 || 1;
  const f = ((v: number) => r0 + ((Math.log10(Math.max(v, Number.MIN_VALUE)) - l0) / span) * (r1 - r0)) as Scale;
  f.invert = (px) => 10 ** (l0 + ((px - r0) / (r1 - r0 || 1)) * span);
  f.ticks = (count = 5) => {
    // Powers of ten with 2× and 5× steps between, thinned to about `count`.
    const out: number[] = [];
    for (let e = Math.floor(l0); e <= Math.ceil(l0 + span); e++) {
      for (const m of [1, 2, 5]) {
        const v = m * 10 ** e;
        if (v >= d0 * (1 - 1e-9) && v <= d1 * (1 + 1e-9)) out.push(v);
      }
    }
    // Under three round ratios in view (a range of 2–10×), round linear steps label it better.
    if (out.length < 3) return niceTicks(d0, d1, count);
    if (out.length <= count) return out;
    const step = Math.ceil(out.length / count);
    return out.filter((_, i) => i % step === 0);
  };
  f.log = true;
  return f;
}

/** Log when the domain spans more than `ratio`× and is positive; linear otherwise. */
export function priceScale(domain: [number, number], range: [number, number], ratio = 3): Scale {
  return domain[0] > 0 && domain[1] / domain[0] > ratio ? logScale(domain, range) : linearScale(domain, range);
}

/** Round tick values (1, 2, 5 × 10^n steps) covering [lo, hi]. */
export function niceTicks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

/** Pads a price domain by `pad` (as a ratio on log axes) so marks don't sit on the edge. */
export function padDomain([lo, hi]: [number, number], pad = 0.06): [number, number] {
  if (!(lo > 0) || !(hi > 0)) return [lo, hi];
  if (hi <= lo) return [lo * 0.9, hi * 1.1];
  const k = (hi / lo) ** pad;
  return [lo / k, hi * k];
}
