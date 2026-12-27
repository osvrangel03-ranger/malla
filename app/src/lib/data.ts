import type { RouteIndex } from '../types';
import type { RoutePath } from './trip';

let indexCache: RouteIndex | null = null;
let pathsCache: RoutePath[] | null = null;

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`No se pudo cargar ${url} (${response.status}).`);
  }
  return (await response.json()) as T;
}

export async function loadIndex(): Promise<RouteIndex> {
  if (!indexCache) indexCache = await getJson<RouteIndex>('/data/index.json');
  return indexCache;
}

/** Todos los trazados en un solo archivo, para dibujar y comparar rutas. */
export async function loadPaths(): Promise<RoutePath[]> {
  pathsCache ??= await getJson<RoutePath[]>('/data/trazados.json');
  return pathsCache;
}

export function clearDataCache(): void {
  indexCache = null;
  pathsCache = null;
}
