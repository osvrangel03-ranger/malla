import { useId, useRef } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { LatLng } from '../types';
import { pathToD } from '../lib/geo';
import type { Projection } from '../lib/geo';

export type MapPath = {
  id: string;
  points: LatLng[];
  color: string;
  width?: number;
  dimmed?: boolean;
};

export type MapMarker = {
  point: LatLng;
  color: string;
  label?: string;
  kind?: 'start' | 'end' | 'destination' | 'nearest' | 'user';
  radius?: number;
};

export type MapLabel = {
  point: LatLng;
  text: string;
};

type PathCanvasProps = {
  projection: Projection;
  paths: MapPath[];
  markers?: MapMarker[];
  labels?: MapLabel[];
  onPick?: (point: LatLng) => void;
  onPathClick?: (id: string) => void;
  ariaLabel: string;
  className?: string;
};

export function PathCanvas({
  projection,
  paths,
  markers = [],
  labels = [],
  onPick,
  onPathClick,
  ariaLabel,
  className,
}: PathCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/:/g, '');
  const gridId = `grid-${uid}`;

  const pickPoint = (clientX: number, clientY: number) => {
    if (!onPick || !svgRef.current) return;
    const svg = svgRef.current;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const local = point.matrixTransform(matrix.inverse());
    onPick(projection.unproject(local.x, local.y));
  };

  const handleClick = (event: MouseEvent<SVGSVGElement>) => {
    pickPoint(event.clientX, event.clientY);
  };

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (!onPick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect) pickPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    }
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${projection.width} ${projection.height}`}
      className={['path-canvas', onPick ? 'is-interactive' : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
      role={onPick ? 'button' : 'img'}
      aria-label={ariaLabel}
      tabIndex={onPick ? 0 : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <defs>
        <pattern id={gridId} width="100" height="100" patternUnits="userSpaceOnUse">
          <path
            d="M100 0H0V100"
            fill="none"
            stroke="rgba(23, 24, 26, 0.05)"
            strokeWidth="1"
          />
        </pattern>
      </defs>

      <rect width={projection.width} height={projection.height} fill="#e9e5db" />
      <rect width={projection.width} height={projection.height} fill={`url(#${gridId})`} />

      {paths.map((path) => {
        const d = pathToD(path.points, projection);
        const width = path.width ?? 12;
        return (
          <g key={path.id} opacity={path.dimmed ? 0.14 : 1}>
            <path
              d={d}
              fill="none"
              stroke="#f8f6f0"
              strokeWidth={width + 8}
              strokeOpacity={0.95}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              fill="none"
              stroke={path.color}
              strokeWidth={width}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={onPathClick ? 'map-path is-clickable' : 'map-path'}
              onClick={
                onPathClick
                  ? (event) => {
                      event.stopPropagation();
                      onPathClick(path.id);
                    }
                  : undefined
              }
            />
            {onPathClick ? (
              <path
                d={d}
                fill="none"
                stroke="transparent"
                strokeWidth={width + 28}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="map-path-hit"
                pointerEvents="stroke"
                onClick={(event) => {
                  event.stopPropagation();
                  onPathClick(path.id);
                }}
              />
            ) : null}
          </g>
        );
      })}

      {labels.map((label) => {
        const [x, y] = projection.project(label.point);
        return (
          <text
            key={`${label.text}-${x}-${y}`}
            x={x}
            y={y}
            textAnchor="middle"
            className="map-city-label"
          >
            {label.text}
          </text>
        );
      })}

      {markers.map((marker, index) => {
        const [x, y] = projection.project(marker.point);
        const isDestination = marker.kind === 'destination';
        const isNearest = marker.kind === 'nearest';
        const radius = marker.radius ?? (isDestination || isNearest ? 23 : 15);
        const labelY = isNearest ? y + radius + 42 : y - radius - 20;
        return (
          <g key={`${marker.kind ?? 'marker'}-${x}-${y}-${index}`}>
            <circle cx={x} cy={y} r={radius + 10} fill="#fbfaf7" opacity={0.85} />
            <circle
              cx={x}
              cy={y}
              r={radius}
              fill={isDestination || isNearest ? marker.color : '#fbfaf7'}
              stroke={marker.color}
              strokeWidth={isDestination || isNearest ? 3 : 4}
            />
            {marker.label ? (
              <text
                x={x}
                y={labelY}
                textAnchor="middle"
                className="map-marker-label"
              >
                {marker.label}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
