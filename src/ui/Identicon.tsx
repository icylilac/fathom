/** Draws a wallet's identicon as a small rounded SVG. */
import { identicon } from './identicon.ts';

export function Identicon({ address, size = 20 }: { address: string; size?: number }) {
  const { hue, cells } = identicon(address);
  return (
    <svg className="identicon" width={size} height={size} viewBox="0 0 5 5" aria-hidden="true" shapeRendering="crispEdges">
      <rect width={5} height={5} rx={1} fill={`hsl(${hue} 30% 18%)`} />
      {cells.flatMap((row, r) => row.map((on, c) => (on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill={`hsl(${hue} 70% 72%)`} /> : null)))}
    </svg>
  );
}
