/**
 * Shimmering placeholders in the shape of what's coming, in place of a bare "Loading…". The
 * label is read out to screen readers and shown small above the shapes.
 */

export type SkeletonShape = 'cards' | 'chart' | 'rows' | 'line';

function Shape({ shape, count }: { shape: SkeletonShape; count: number }) {
  if (shape === 'cards') {
    return (
      <div className="grid skeleton-cards">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="card">
            <span className="sk sk-label" />
            <span className="sk sk-value" />
            <span className="sk sk-sub" />
          </div>
        ))}
      </div>
    );
  }
  if (shape === 'chart') return <span className="sk sk-chart" />;
  if (shape === 'rows') {
    return (
      <div className="skeleton-rows">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="sk sk-row" style={{ width: `${100 - (i % 3) * 12}%` }} />
        ))}
      </div>
    );
  }
  return <span className="sk sk-line" />;
}

export function Skeleton({ label, shapes, progress }: { label: string; shapes: readonly (readonly [SkeletonShape, number?])[]; progress?: number }) {
  return (
    <div className="skeleton" role="status" aria-live="polite" aria-busy="true">
      <div className="skeleton-label">{label}</div>
      {progress !== undefined && (
        <div className="meter" aria-hidden="true">
          <span style={{ width: `${Math.max(2, Math.min(100, progress))}%` }} />
        </div>
      )}
      <div aria-hidden="true">
        {shapes.map(([shape, count = 1], i) => (
          <Shape key={i} shape={shape} count={count} />
        ))}
      </div>
    </div>
  );
}
