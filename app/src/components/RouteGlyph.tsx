import { useMemo } from 'react';
import type { LatLng } from '../types';
import { createProjection, pathToD } from '../lib/geo';

type RouteGlyphProps = {
  points: LatLng[];
  color: string;
  className?: string;
};

// Dibujo pequeño del trazado real para las tarjetas. No es decorativo:
// usa la misma geometría simplificada que vive en index.json.
export function RouteGlyph({ points, color, className }: RouteGlyphProps) {
  const projection = useMemo(() => createProjection(points, 300, 170, 20), [points]);
  if (points.length < 2) return null;

  const d = pathToD(points, projection);
  const start = projection.project(points[0]);
  const end = projection.project(points[points.length - 1]);

  return (
    <svg
      viewBox="0 0 300 170"
      className={['route-glyph', className ?? ''].filter(Boolean).join(' ')}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={4.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={start[0]} cy={start[1]} r={4.6} fill={color} />
      <circle cx={end[0]} cy={end[1]} r={4.1} fill="#ececef" stroke={color} strokeWidth={2.8} />
    </svg>
  );
}
