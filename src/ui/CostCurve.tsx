/**
 * A small line under the size slider: the all-in cost of the cheapest route at every size, on the
 * slider's log scale, with a dot at the size picked. Shows where a token's pools run out of depth.
 */
import { useMemo } from 'react';
import type { Pool } from '../cg/types.ts';
import type { Side } from '../exit/quote.ts';
import { costCurve } from './exitView.ts';
import { finePct } from './format.ts';
import { linearScale, logScale } from './scale.ts';
import { MIN_SIZE_USD } from './sizeSlider.ts';

const W = 1100;
const H = 90;
const PAD = { left: 8, right: 8, top: 14, bottom: 16 };

export interface CostCurveProps {
  pools: readonly Pool[];
  side: Side;
  priceUsd: number | null;
  /** The slider's top, so the curve lines up with it. */
  maxUsd: number;
  sizeUsd: number;
}

export function CostCurve({ pools, side, priceUsd, maxUsd, sizeUsd }: CostCurveProps) {
  const curve = useMemo(() => costCurve(pools, side, priceUsd, MIN_SIZE_USD, maxUsd, 32), [pools, side, priceUsd, maxUsd]);
  if (curve.length < 2) return null;
  const top = Math.max(0.01, ...curve.map((p) => p.cost));
  const x = logScale([MIN_SIZE_USD, maxUsd], [PAD.left, W - PAD.right]);
  const y = linearScale([0, top], [H - PAD.bottom, PAD.top]);
  const d = curve.map((p, i) => `${i ? 'L' : 'M'}${x(p.sizeUsd).toFixed(1)},${y(Math.max(0, p.cost)).toFixed(1)}`).join('');
  // The dot sits on the curve where the picked size falls between two points.
  const after = curve.findIndex((p) => p.sizeUsd >= sizeUsd);
  const a = curve[Math.max(0, after - 1)]!;
  const b = curve[after === -1 ? curve.length - 1 : after]!;
  const t = b.sizeUsd > a.sizeUsd ? (Math.log(sizeUsd) - Math.log(a.sizeUsd)) / (Math.log(b.sizeUsd) - Math.log(a.sizeUsd)) : 0;
  const here = a.cost + (b.cost - a.cost) * Math.min(1, Math.max(0, t));

  return (
    <svg
      className="cost-curve"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`All-in cost by size: about ${finePct(here)} at this size, up to ${finePct(top)} at the largest`}
    >
      <line className="base" x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} />
      <path d={d} />
      <circle cx={x(Math.min(maxUsd, Math.max(MIN_SIZE_USD, sizeUsd)))} cy={y(Math.max(0, here))} r={4} />
      <text x={PAD.left} y={10}>
        All-in cost by size
      </text>
      <text x={W - PAD.right} y={10} textAnchor="end">
        {finePct(top).replace(/^\+/, '')} at the top
      </text>
    </svg>
  );
}
