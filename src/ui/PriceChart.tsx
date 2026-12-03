/**
 * The token chart: 30 days of price with the waterline and the breakeven walls drawn over it.
 * Plain SVG in a fixed viewBox that scales to the container.
 */
import type { Wall } from '../basis/walls.ts';
import type { Candle } from '../cg/types.ts';
import { priceDomain } from './chartModel.ts';
import { usd } from './format.ts';
import { linearScale, priceScale } from './scale.ts';

export interface PriceChartProps {
  candles: readonly Candle[];
  priceUsd: number | null;
  waterlineUsd: number | null;
  walls: readonly Wall[];
}

const W = 960;
const H = 420;
const PLOT = { left: 12, right: 760, top: 20, bottom: 388 };
const AXIS_X = 892;

export function PriceChart({ candles, priceUsd, waterlineUsd, walls }: PriceChartProps) {
  const domain = priceDomain({ candles, priceUsd, waterlineUsd, walls });
  if (!domain) return <div className="chart-empty">No price history for this token yet.</div>;

  const y = priceScale(domain, [PLOT.bottom, PLOT.top]);
  const t0 = candles[0]?.t ?? 0;
  const t1 = candles[candles.length - 1]?.t ?? 1;
  const x = linearScale([t0, t1 > t0 ? t1 : t0 + 1], [PLOT.left, PLOT.right]);
  const line = candles.map((c, i) => `${i ? 'L' : 'M'}${x(c.t).toFixed(1)},${y(c.c).toFixed(1)}`).join('');
  const last = candles[candles.length - 1];

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Price over the last 30 days">
      <g className="grid">
        {y.ticks(5).map((v) => (
          <g key={v}>
            <line x1={PLOT.left} x2={PLOT.right} y1={y(v)} y2={y(v)} />
            <text x={AXIS_X} y={y(v)} dy="0.32em" textAnchor="end">
              {usd(v)}
            </text>
          </g>
        ))}
      </g>

      {line && <path className="price" d={line} />}
      {last && priceUsd !== null && <circle className="price-dot" cx={x(last.t)} cy={y(priceUsd)} r={5} />}

      <text className="axis-note" x={PLOT.left} y={H - 8}>
        {candles.length ? `${new Date(t0 * 1000).toISOString().slice(0, 10)} → now · 4h candles${y.log ? ' · log scale' : ''}` : 'Current price only'}
      </text>
    </svg>
  );
}
