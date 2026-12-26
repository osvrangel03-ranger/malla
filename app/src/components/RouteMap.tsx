import { useMemo } from 'react';
import type { LatLng, RouteDetail } from '../types';
import { createProjection, haversine } from '../lib/geo';
import { PathCanvas } from './PathCanvas';
import type { MapMarker } from './PathCanvas';

type RouteMapProps = {
  route: RouteDetail;
  color: string;
  destination?: LatLng | null;
  nearest?: LatLng | null;
  userLocation?: LatLng | null;
  showEnds?: boolean;
  destinationLabel?: string | null;
  markerLabels?: boolean;
  onPick?: (point: LatLng) => void;
  ariaLabel?: string;
  className?: string;
};

// Si el inicio y el fin están a menos de esta distancia, la ruta es circular:
// mostramos una sola base en vez de dos etiquetas encimadas.
const LOOP_THRESHOLD_METERS = 250;

export function RouteMap({
  route,
  color,
  destination,
  nearest,
  userLocation,
  showEnds = true,
  destinationLabel = 'Tu destino',
  markerLabels = true,
  onPick,
  ariaLabel,
  className,
}: RouteMapProps) {
  const projection = useMemo(() => createProjection(route.path, 1000, 1000, 92), [route.path]);
  const start = route.path[0];
  const end = route.path[route.path.length - 1];
  // Las etiquetas de inicio y fin se enciman cuando los extremos caen casi en el
  // mismo lugar del dibujo. En ese caso mostramos una sola base.
  const endsTogether = Boolean(
    start &&
      end &&
      (haversine(start, end) < LOOP_THRESHOLD_METERS ||
        (() => {
          const [sx, sy] = projection.project(start);
          const [ex, ey] = projection.project(end);
          return Math.hypot(sx - ex, sy - ey) < 110;
        })()),
  );
  const isLoop = endsTogether;
  const markers: MapMarker[] = [];

  if (showEnds && start) {
    markers.push({
      point: start,
      color,
      label: markerLabels ? (isLoop ? 'Base' : (route.stops[0]?.name ?? 'Inicio')) : undefined,
      kind: 'start',
    });
  }
  if (showEnds && end && !isLoop) {
    markers.push({
      point: end,
      color,
      label: markerLabels
        ? (route.stops[route.stops.length - 1]?.name ?? 'Fin')
        : undefined,
      kind: 'end',
    });
  }
  if (destination) {
    markers.push({
      point: destination,
      color: '#c94427',
      label: markerLabels ? (destinationLabel ?? undefined) : undefined,
      kind: 'destination',
      radius: nearest ? 13 : 23,
    });
  }
  if (nearest) {
    markers.push({
      point: nearest,
      color: '#16645c',
      label: markerLabels ? 'Bájate aquí' : undefined,
      kind: 'nearest',
    });
  }
  if (userLocation) {
    markers.push({
      point: userLocation,
      color: '#2f527d',
      label: markerLabels ? 'Tú' : undefined,
      kind: 'user',
    });
  }

  return (
    <PathCanvas
      projection={projection}
      paths={[{ id: route.id, points: route.path, color, width: 16 }]}
      markers={markers}
      onPick={onPick}
      ariaLabel={ariaLabel ?? `Trazado de la ruta ${route.shortName}`}
      className={className}
    />
  );
}
