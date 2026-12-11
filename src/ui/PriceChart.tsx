/**
 * The token chart: 30 days of price with the holders' avg entry and the breakeven walls drawn over it.
 * Plain SVG in a fixed viewBox that scales to the container.
 */
import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Bin } from '../basis/bins.ts';
import type { Wall } from '../basis/walls.ts';
import type { Candle } from '../cg/types.ts';
import { dragPrice, nearestIndex, nudgePrice, priceDomain, spreadLabels, wallsInView, type SnapTarget } from './chartModel.ts';
import { pct, shortDate, signedPct, usd } from './format.ts';
import { linearScale, priceScale } from './scale.ts';

export interface PriceChartProps {
  candles: readonly Candle[];
  priceUsd: number | null;
  waterlineUsd: number | null;
  walls: readonly Wall[];
  /** Cost-basis profile, drawn as a side histogram: how much supply was bought at each price. */
  profile?: readonly Bin[];
  /** The chosen wallet's average buy price: a "you are here" line across the chart and a marker on the profile. */
  youUsd?: number | null;
  /** The what-if price the reader dragged to, drawn as a line with a handle; null for none. */
  whatIfUsd?: number | null;
  /** Called as the reader drags the what-if handle or moves it with the keyboard; null clears it. Without it, there is no handle. */
  onWhatIf?: (priceUsd: number | null) => void;
  /** Levels the handle snaps to when dragged close. */
  snaps?: readonly SnapTarget[];
  /** How many days the candles cover, for the chart's label. Default 30. */
  days?: number;
}

const W = 960;
const H = 420;
const PLOT = { left: 12, right: 760, top: 20, bottom: 388 };
const PROFILE = { left: 772, right: 846 };
const AXIS_X = 912;

export function PriceChart({
  candles,
  priceUsd,
  waterlineUsd,
  walls,
  profile = [],
  youUsd = null,
  whatIfUsd = null,
  onWhatIf,
  snaps = [],
  days = 30,
}: PriceChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  // On phones the chart scrolls sideways (see .chart-scroll); start at today's end, where the price is.
  const startAtNow = useCallback((el: HTMLDivElement | null) => {
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);
  const domain = priceDomain({ candles, priceUsd, waterlineUsd, walls, youUsd });
  if (!domain) return <div className="chart-empty">No price history for this token yet.</div>;

  const y = priceScale(domain, [PLOT.bottom, PLOT.top]);
  const t0 = candles[0]?.t ?? 0;
  const t1 = candles[candles.length - 1]?.t ?? 1;
  const x = linearScale([t0, t1 > t0 ? t1 : t0 + 1], [PLOT.left, PLOT.right]);
  const line = candles.map((c, i) => `${i ? 'L' : 'M'}${x(c.t).toFixed(1)},${y(c.c).toFixed(1)}`).join('');
  const last = candles[candles.length - 1];
  const { shown } = wallsInView(walls, domain);
  const bins = profile.filter((b) => b.amount > 0 && b.hi >= domain[0] && b.lo <= domain[1]);
  const maxBin = Math.max(1e-12, ...bins.map((b) => b.amount));

  function onMove(e: PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!box || !candles.length) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    setHover(
      nearestIndex(
        candles.map((c) => x(c.t)),
        px,
      ),
    );
  }
  function priceAt(e: PointerEvent<SVGElement>): number | null {
    const box = (e.currentTarget as SVGElement).ownerSVGElement?.getBoundingClientRect();
    if (!box || !domain) return null;
    const py = ((e.clientY - box.top) / box.height) * H;
    return dragPrice(py, y, y.invert, domain, snaps).priceUsd;
  }
  function onRailDown(e: PointerEvent<SVGRectElement>) {
    if (!onWhatIf) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    const p = priceAt(e);
    if (p !== null) onWhatIf(p);
  }
  function onRailMove(e: PointerEvent<SVGRectElement>) {
    if (!dragging || !onWhatIf) return;
    const p = priceAt(e);
    if (p !== null) onWhatIf(p);
  }
  function onRailKey(e: KeyboardEvent<SVGRectElement>) {
    if (!onWhatIf || !domain) return;
    const start = whatIfUsd ?? priceUsd;
    if (e.key === 'Escape' || e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onWhatIf(null);
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && start !== null) {
      e.preventDefault();
      onWhatIf(nudgePrice(start, e.key === 'ArrowUp' ? 1 : -1, e.shiftKey, domain));
    }
  }

  const hc = hover !== null ? candles[hover] : undefined;
  const tipX = hc ? Math.min(x(hc.t) + 10, PLOT.right - 178) : 0;

  // Labels sit at the right end of the plot, nudged apart so the avg entry and walls never collide.
  const you = youUsd !== null && youUsd >= domain[0] && youUsd <= domain[1] ? youUsd : null;
  const whatIf = whatIfUsd !== null ? Math.min(domain[1], Math.max(domain[0], whatIfUsd)) : null;
  // When the handle sits on a level, its tag says which one.
  const onLevel = whatIfUsd !== null ? snaps.find((s) => Math.abs(s.priceUsd / whatIfUsd - 1) < 1e-3) : undefined;
  const marks = [
    ...(waterlineUsd !== null ? [{ key: 'waterline', y: y(waterlineUsd), text: `Avg entry ${usd(waterlineUsd)}`, cls: 'label-waterline' }] : []),
    ...(you !== null ? [{ key: 'you', y: y(you), text: `You ${usd(you)}`, cls: 'label-you' }] : []),
    ...shown.map((w) => ({
      key: `wall-${w.priceUsd}`,
      y: y(w.priceUsd),
      text: `Wall ${usd(w.priceUsd)} · ${pct(w.share * 100)} of underwater`,
      cls: 'label-wall',
    })),
  ];
  const labelY = spreadLabels(
    marks.map((m) => m.y - 6),
    15,
    PLOT.top + 4,
    PLOT.bottom - 4,
  );

  return (
    <div className="chart-scroll" ref={startAtNow}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Price over the last ${days} days`}>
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

        <g className="walls">
          {shown.map((w) => {
            const top = y(Math.min(w.hi, domain[1]));
            const bottom = y(Math.max(w.lo, domain[0]));
            return (
              <g key={w.priceUsd}>
                <rect x={PLOT.left} width={PLOT.right - PLOT.left} y={top} height={Math.max(2, bottom - top)} style={{ opacity: 0.1 + 0.25 * w.strength }} />
                <line x1={PLOT.left} x2={PLOT.right} y1={y(w.priceUsd)} y2={y(w.priceUsd)} />
              </g>
            );
          })}
        </g>

        <g className="profile" aria-label="Supply by buy price">
          {bins.map((b) => {
            const top = y(Math.min(b.hi, domain[1]));
            const bottom = y(Math.max(b.lo, domain[0]));
            const len = Math.max(2, (b.amount / maxBin) * (PROFILE.right - PROFILE.left));
            return (
              <rect
                key={b.lo}
                className={priceUsd !== null && b.mid > priceUsd ? 'under' : 'over'}
                x={PROFILE.left}
                width={len}
                y={top + 1}
                height={Math.max(1, bottom - top - 2)}
                rx={1}
              />
            );
          })}
          {bins.length > 0 && (
            <text className="axis-note" x={PROFILE.left} y={PLOT.top - 6}>
              Bought at
            </text>
          )}
          {you !== null && (
            <g className="you-marker" aria-label={`You bought at ${usd(you)}`}>
              <line x1={PROFILE.left - 4} x2={PROFILE.right} y1={y(you)} y2={y(you)} />
              <path d={`M${PROFILE.left - 10},${y(you) - 5}L${PROFILE.left - 2},${y(you)}L${PROFILE.left - 10},${y(you) + 5}Z`} />
            </g>
          )}
        </g>

        {line && <path className="price" d={line} />}

        {waterlineUsd !== null && <line className="waterline" x1={PLOT.left} x2={PLOT.right} y1={y(waterlineUsd)} y2={y(waterlineUsd)} />}
        {you !== null && <line className="you" x1={PLOT.left} x2={PLOT.right} y1={y(you)} y2={y(you)} />}

        {whatIf !== null && (
          <g className="what-if">
            <line x1={PLOT.left} x2={PLOT.right} y1={y(whatIf)} y2={y(whatIf)} />
            <rect x={PLOT.right + 2} y={y(whatIf) - (onLevel ? 20 : 11)} width={AXIS_X - PLOT.right + 44} height={onLevel ? 40 : 22} rx={6} />
            <text x={PLOT.right + 10} y={y(whatIf) - (onLevel ? 9 : 0)} dy="0.32em">
              {usd(whatIf)}
            </text>
            {onLevel && (
              <text className="what-if-level" x={PLOT.right + 10} y={y(whatIf) + 9} dy="0.32em">
                {onLevel.label}
              </text>
            )}
          </g>
        )}

        <g className="labels">
          {marks.map((m, i) => (
            <text key={m.key} className={m.cls} x={PLOT.right - 6} y={labelY[i]} textAnchor="end">
              {m.text}
            </text>
          ))}
        </g>
        {last && priceUsd !== null && <circle className="price-dot" cx={x(last.t)} cy={y(priceUsd)} r={5} />}

        {hc && (
          <g className="hover" pointerEvents="none">
            <line x1={x(hc.t)} x2={x(hc.t)} y1={PLOT.top} y2={PLOT.bottom} />
            <circle cx={x(hc.t)} cy={y(hc.c)} r={5} />
            <rect x={tipX} y={PLOT.top + 4} width={168} height={40 + (waterlineUsd !== null ? 18 : 0) + (you !== null ? 18 : 0)} rx={8} />
            <text x={tipX + 10} y={PLOT.top + 22}>
              {shortDate(hc.t * 1000)}
            </text>
            <text x={tipX + 10} y={PLOT.top + 40} className="strong">
              {usd(hc.c)}
            </text>
            {waterlineUsd !== null && (
              <text x={tipX + 10} y={PLOT.top + 56}>
                {signedPct(hc.c / waterlineUsd - 1)} vs avg entry
              </text>
            )}
            {you !== null && (
              <text x={tipX + 10} y={PLOT.top + (waterlineUsd !== null ? 74 : 56)}>
                {signedPct(hc.c / you - 1)} vs your average
              </text>
            )}
          </g>
        )}
        <rect
          className="hit"
          x={PLOT.left}
          y={PLOT.top}
          width={PLOT.right - PLOT.left}
          height={PLOT.bottom - PLOT.top}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        />

        {onWhatIf && whatIf === null && (
          <text className="rail-hint" x={(PLOT.right + W) / 2} y={PLOT.bottom - 8} textAnchor="middle">
            ↕ drag: what if
          </text>
        )}
        {onWhatIf && (
          <rect
            className={`rail${dragging ? ' dragging' : ''}`}
            x={PLOT.right}
            y={PLOT.top}
            width={W - PLOT.right}
            height={PLOT.bottom - PLOT.top}
            tabIndex={0}
            role="slider"
            aria-label="What-if price: drag up or down, or use the arrow keys (Shift for bigger steps, Escape to clear)"
            aria-valuemin={domain[0]}
            aria-valuemax={domain[1]}
            aria-valuenow={whatIfUsd ?? priceUsd ?? undefined}
            aria-valuetext={whatIfUsd !== null ? `What if ${usd(whatIfUsd)}` : 'No what-if price'}
            onPointerDown={onRailDown}
            onPointerMove={onRailMove}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            onKeyDown={onRailKey}
          />
        )}

        <text className="axis-note" x={PLOT.left} y={H - 8}>
          {candles.length ? `${new Date(t0 * 1000).toISOString().slice(0, 10)} → now · 4h candles${y.log ? ' · log scale' : ''}` : 'Current price only'}
        </text>
      </svg>
    </div>
  );
}
