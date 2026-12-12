/**
 * Small drawings for the home page's feature tiles, in the night desk palette. They're diagrams of
 * what each feature shows, not data: no numbers, so nothing on them can be mistaken for a reading.
 */
import type { Art } from '../home/model.ts';

const MINT = 'var(--mint)';
const ROSE = 'var(--rose)';
const LILAC = 'var(--lilac)';
const LINE = 'rgba(203,191,211,0.25)';

export function FeatureArt({ art }: { art: Art }) {
  return (
    <svg className="feature-art" viewBox="0 0 160 80" aria-hidden="true" focusable="false">
      {art === 'entry' && (
        <>
          <rect x="8" y="14" width="120" height="5" rx="2" fill={LILAC} opacity="0.55" />
          <rect x="8" y="26" width="120" height="5" rx="2" fill={LILAC} opacity="0.35" />
          <line x1="8" y1="40" x2="128" y2="40" stroke={ROSE} strokeDasharray="4 3" />
          <polyline points="8,62 22,58 34,64 48,52 60,57 74,49 88,60 102,55 116,66 128,63" fill="none" stroke={MINT} strokeWidth="2" />
          <rect x="136" y="12" width="16" height="7" fill={ROSE} opacity="0.8" />
          <rect x="136" y="24" width="11" height="7" fill={ROSE} opacity="0.6" />
          <rect x="136" y="36" width="7" height="7" fill={ROSE} opacity="0.4" />
        </>
      )}
      {art === 'stand' && (
        <>
          {[18, 34, 50, 66, 82, 98, 114, 130].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={70 - [20, 34, 48, 40, 26, 18, 30, 12][i]!}
              width="12"
              height={[20, 34, 48, 40, 26, 18, 30, 12][i]}
              rx="2"
              fill={LILAC}
              opacity="0.4"
            />
          ))}
          <rect x="66" y="30" width="12" height="40" rx="2" fill={MINT} />
          <circle cx="72" cy="20" r="6" fill="none" stroke={MINT} strokeWidth="2" />
          <line x1="8" y1="70" x2="152" y2="70" stroke={LINE} />
        </>
      )}
      {art === 'exit' && (
        <>
          <path d="M10 66 C 60 64, 100 58, 150 14" fill="none" stroke={ROSE} strokeWidth="2" />
          <line x1="10" y1="70" x2="150" y2="70" stroke={LINE} />
          <circle cx="72" cy="61" r="5" fill={MINT} />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={14 + i * 28} y={14 + i * 12} width={70 - i * 18} height="7" rx="3" fill={i === 0 ? MINT : LILAC} opacity={i === 0 ? 0.9 : 0.4} />
          ))}
        </>
      )}
      {art === 'board' && (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(10 ${10 + i * 16})`}>
              <circle cx="5" cy="5" r="5" fill={LILAC} opacity="0.5" />
              <rect x="16" y="2" width="36" height="6" rx="3" fill={LINE} />
              <rect x="62" y="2" width="78" height="6" rx="3" fill={LINE} />
              <rect x="62" y="2" width={70 - i * 16} height="6" rx="3" fill={ROSE} opacity={0.9 - i * 0.15} />
            </g>
          ))}
        </>
      )}
      {art === 'snapshot' && (
        <>
          <rect x="30" y="10" width="100" height="60" rx="8" fill="none" stroke={LILAC} opacity="0.6" />
          <rect x="42" y="22" width="52" height="6" rx="3" fill={LINE} />
          <rect x="42" y="34" width="70" height="6" rx="3" fill={LINE} />
          <rect x="42" y="46" width="40" height="6" rx="3" fill={LINE} />
          <circle cx="118" cy="58" r="14" fill="var(--ground)" stroke={MINT} strokeWidth="2" />
          <polyline points="111,58 116,63 125,53" fill="none" stroke={MINT} strokeWidth="2.5" />
        </>
      )}
      {art === 'extension' && (
        <>
          <rect x="10" y="10" width="140" height="60" rx="6" fill="none" stroke={LINE} />
          <line x1="10" y1="22" x2="150" y2="22" stroke={LINE} />
          {[18, 26, 34].map((x) => (
            <circle key={x} cx={x} cy="16" r="2.2" fill={LINE} />
          ))}
          <polyline points="20,58 40,50 60,54 80,40 100,46 120,34" fill="none" stroke={MINT} strokeWidth="2" opacity="0.7" />
          <rect x="96" y="28" width="46" height="16" rx="8" fill="var(--ground)" stroke={ROSE} />
          <circle cx="106" cy="36" r="3" fill={ROSE} />
          <rect x="113" y="34" width="22" height="4" rx="2" fill={ROSE} opacity="0.7" />
        </>
      )}
    </svg>
  );
}
