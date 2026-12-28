import type { RouteIndexEntry } from '../types';
import { expand, matcher, toDoc } from './search';
import type { Doc } from './search';

const docs = new WeakMap<RouteIndexEntry, Doc>();
const docOf = (route: RouteIndexEntry) => {
  const known = docs.get(route) ?? toDoc(`${route.shortName} ${route.longName}`);
  docs.set(route, known);
  return known;
};
// En una búsqueda de rutas estas palabras no distinguen a ninguna.
const GENERIC = /\b(rutas?|micro|combi|cami[oó]n(es)?|autob[uú]s|que|va|van|pasan?)\b/gi;

/** Rutas por número o destino, la que mejor responde primero. */
export function findRoutes(routes: RouteIndexEntry[], query: string): RouteIndexEntry[] {
  const text = query.replace(GENERIC, ' ').trim();
  if (!text) return routes;
  const score = matcher(expand(text));
  return routes
    .map((route) => ({ route, value: score(docOf(route)) }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value)
    .map(({ route }) => route);
}
