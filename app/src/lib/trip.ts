import type { LatLng } from '../types';
import { nearestPointOnPath } from './geo';
import type { NearestPathPoint } from './geo';

export type RoutePath = { id: string; path: LatLng[] };

export type DirectTrip = {
  id: string;
  board: NearestPathPoint;
  exit: NearestPathPoint;
  walkMeters: number;
};

/** Lo más que se camina de cada lado para considerar que una ruta te sirve. */
export const MAX_WALK_METERS = 500;

/**
 * Rutas que pasan cerca de los dos puntos, de la que menos camina a la que más.
 * No calcula transbordos ni afirma el sentido: ese dato no está verificado.
 */
export function findDirectTrips(from: LatLng, to: LatLng, routes: RoutePath[]): DirectTrip[] {
  const trips: DirectTrip[] = [];
  for (const route of routes) {
    const board = nearestPointOnPath(from, route.path);
    if (!board || board.distanceMeters > MAX_WALK_METERS) continue;
    const exit = nearestPointOnPath(to, route.path);
    if (!exit || exit.distanceMeters > MAX_WALK_METERS) continue;
    trips.push({
      id: route.id,
      board,
      exit,
      walkMeters: board.distanceMeters + exit.distanceMeters,
    });
  }
  return trips.sort((a, b) => a.walkMeters - b.walkMeters);
}
