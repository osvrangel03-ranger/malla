import type { LatLng } from '../types';
import { haversine, nearestPointOnPath } from './geo';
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

/** La ruta puede pasar varias veces cerca de ti: ida y vuelta por la misma calle. */
const SAME_PLACE_METERS = 80;
/** Caminar 1 m pesa como 4 m arriba del camión: sirve para ordenar, no es un horario. */
const WALK_WEIGHT = 4;

type Pass = NearestPathPoint & { along: number };

function passesNear(point: LatLng, path: LatLng[]): Pass[] {
  const best = nearestPointOnPath(point, path);
  if (!best || best.distanceMeters > MAX_WALK_METERS) return [];
  const limit = Math.min(best.distanceMeters + SAME_PLACE_METERS, MAX_WALK_METERS);
  const passes: Pass[] = [];
  let along = 0;
  for (let index = 0; index < path.length - 1; index += 1) {
    const near = nearestPointOnPath(point, [path[index], path[index + 1]]);
    if (near && near.distanceMeters <= limit) {
      passes.push({
        ...near,
        segmentIndex: index,
        along: along + haversine(path[index], near.point),
      });
    }
    along += haversine(path[index], path[index + 1]);
  }
  return passes;
}

/**
 * Rutas que pasan cerca de los dos puntos, primero las que piden caminar menos y dan menos
 * vuelta. No calcula transbordos ni afirma el sentido: ese dato no está verificado.
 */
export function findDirectTrips(from: LatLng, to: LatLng, routes: RoutePath[]): DirectTrip[] {
  const trips: (DirectTrip & { cost: number })[] = [];
  for (const route of routes) {
    const boards = passesNear(from, route.path);
    if (boards.length === 0) continue;
    let best: (DirectTrip & { cost: number }) | null = null;
    for (const exit of passesNear(to, route.path)) {
      for (const board of boards) {
        const walkMeters = board.distanceMeters + exit.distanceMeters;
        const cost = walkMeters * WALK_WEIGHT + Math.abs(exit.along - board.along);
        if (!best || cost < best.cost) best = { id: route.id, board, exit, walkMeters, cost };
      }
    }
    if (best) trips.push(best);
  }
  return trips.sort((a, b) => a.cost - b.cost);
}
