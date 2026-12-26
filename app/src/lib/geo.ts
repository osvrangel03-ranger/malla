import type { LatLng } from '../types';

const EARTH_RADIUS = 6_371_000;
const LAT_METERS = 110_540;

export type Projection = {
  width: number;
  height: number;
  project: (point: LatLng) => [number, number];
  unproject: (x: number, y: number) => LatLng;
};

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b[0] - a[0]);
  const dLng = toRadians(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a[0])) * Math.cos(toRadians(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
}

export function boundsOf(points: LatLng[]): [number, number, number, number] {
  if (points.length === 0) return [0, 0, 0, 0];
  let minLat = points[0][0];
  let maxLat = points[0][0];
  let minLng = points[0][1];
  let maxLng = points[0][1];
  for (const [lat, lng] of points) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  return [minLat, minLng, maxLat, maxLng];
}

export function createProjection(
  points: LatLng[],
  width = 1000,
  height = 1000,
  padding = 64,
): Projection {
  const [minLat, minLng, maxLat, maxLng] = boundsOf(points);
  const meanLat = (minLat + maxLat) / 2;
  const cosLat = Math.max(Math.cos(toRadians(meanLat)), 0.01);
  const geoWidth = Math.max((maxLng - minLng) * cosLat, 1e-9);
  const geoHeight = Math.max(maxLat - minLat, 1e-9);
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;
  const scale = Math.min(innerWidth / geoWidth, innerHeight / geoHeight);
  const offsetX = (width - geoWidth * scale) / 2;
  const offsetY = (height - geoHeight * scale) / 2;

  return {
    width,
    height,
    project: ([lat, lng]) => [
      offsetX + (lng - minLng) * cosLat * scale,
      offsetY + (maxLat - lat) * scale,
    ],
    unproject: (x, y) => [
      maxLat - (y - offsetY) / scale,
      minLng + (x - offsetX) / (cosLat * scale),
    ],
  };
}

export function pathToD(points: LatLng[], projection: Projection): string {
  return points
    .map((point, index) => {
      const [x, y] = projection.project(point);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

export type NearestPathPoint = {
  point: LatLng;
  distanceMeters: number;
  segmentIndex: number;
};

export function nearestPointOnPath(destination: LatLng, path: LatLng[]): NearestPathPoint | null {
  if (path.length === 0) return null;
  if (path.length === 1) {
    return {
      point: path[0],
      distanceMeters: haversine(destination, path[0]),
      segmentIndex: 0,
    };
  }

  const lngScale = 111_320 * Math.max(Math.cos(toRadians(destination[0])), 0.01);
  const toLocal = ([lat, lng]: LatLng): [number, number] => [
    (lng - destination[1]) * lngScale,
    (lat - destination[0]) * LAT_METERS,
  ];

  let best: NearestPathPoint | null = null;

  for (let index = 0; index < path.length - 1; index += 1) {
    const a = path[index];
    const b = path[index + 1];
    const [ax, ay] = toLocal(a);
    const [bx, by] = toLocal(b);
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const t =
      lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lengthSquared));
    const cx = ax + t * dx;
    const cy = ay + t * dy;
    const distanceMeters = Math.hypot(cx, cy);

    if (!best || distanceMeters < best.distanceMeters) {
      best = {
        point: [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])],
        distanceMeters,
        segmentIndex: index,
      };
    }
  }

  return best;
}

export function nearestStop<T extends { lat: number; lng: number }>(
  stops: T[],
  point: LatLng,
): { stop: T; distanceMeters: number } | null {
  let best: { stop: T; distanceMeters: number } | null = null;
  for (const stop of stops) {
    const distanceMeters = haversine(point, [stop.lat, stop.lng]);
    if (!best || distanceMeters < best.distanceMeters) {
      best = { stop, distanceMeters };
    }
  }
  return best;
}

/** Rumbo en grados del tramo del trazado donde cae un punto. */
export function pathBearing(path: LatLng[], segmentIndex: number): number | null {
  const a = path[segmentIndex];
  const b = path[segmentIndex + 1];
  if (!a || !b) return null;
  const dx = (b[1] - a[1]) * Math.cos(toRadians(a[0]));
  const dy = b[0] - a[0];
  return dx === 0 && dy === 0 ? null : (Math.atan2(dx, dy) * 180) / Math.PI;
}
