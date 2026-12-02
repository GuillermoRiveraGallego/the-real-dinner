import { memo } from 'react';
import { motion, type MotionValue } from 'framer-motion';
import { polar, segmentAngle, segmentColors, segmentPath } from '../../lib/wheel';

function labelFor(name: string, count: number) {
  const max = count <= 4 ? 16 : count <= 8 ? 14 : count <= 14 ? 12 : 10;
  return name.length > max ? `${name.slice(0, max - 1).trimEnd()}…` : name;
}

function fontSize(count: number) {
  if (count <= 4) return 9;
  if (count <= 6) return 8;
  if (count <= 10) return 6.6;
  if (count <= 16) return 5.2;
  return 4.2;
}

/** Ruleta SVG. La rotación la controla el padre con un MotionValue (para animar sin re-renderizar). */
export const Wheel = memo(function Wheel({
  names,
  rotation,
  highlight,
}: {
  names: string[];
  rotation: MotionValue<number>;
  highlight: number | null;
}) {
  const n = names.length;
  const a = segmentAngle(n);
  const colors = segmentColors(n);
  const R = 92;
  const fs = fontSize(n);

  return (
    <motion.svg viewBox="-100 -100 200 200" className="size-full" style={{ rotate: rotation }} aria-hidden>
      <defs>
        <radialGradient id="wheel-shade" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="scale(92)">
          <stop offset="0.25" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      {/* Aro exterior */}
      <circle r="99" fill="#1c1c1f" />
      <circle r="99" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      {names.map((name, i) => {
        const start = i * a;
        const mid = start + a / 2;
        const isWin = highlight === i;
        const dim = highlight !== null && !isWin;
        return (
          <g key={`${i}-${name}`} opacity={dim ? 0.35 : 1} style={{ transition: 'opacity .4s' }}>
            <path d={segmentPath(0, 0, R, start, start + a)} fill={colors[i]} stroke="#0b0b0c" strokeWidth={n > 16 ? 0.6 : 1.2} />
            <text
              transform={`rotate(${mid - 90}) translate(${R * 0.6} 0)${mid > 180 ? ' rotate(180)' : ''}`}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={fs}
              fontWeight={800}
              fill="#0b0b0c"
              style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}
            >
              {labelFor(name, n)}
            </text>
          </g>
        );
      })}
      <circle r={R} fill="url(#wheel-shade)" pointerEvents="none" />
      {/* Remaches */}
      {Array.from({ length: n }, (_, i) => {
        const p = polar(0, 0, 96, i * a);
        return <circle key={i} cx={p.x} cy={p.y} r="1.6" fill="#fff" opacity="0.85" />;
      })}
      {/* Centro */}
      <circle r="17" fill="#0b0b0c" />
      <circle r="17" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <circle r="7" fill="#FF5C1A" />
    </motion.svg>
  );
});
