import type { RouteDetail, RouteIndex, RouteIndexEntry } from '../types';

let indexCache: RouteIndex | null = null;
const routeCache = new Map<string, RouteDetail>();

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

export async function loadRoute(entry: RouteIndexEntry): Promise<RouteDetail> {
  const cached = routeCache.get(entry.id);
  if (cached) return cached;
  const detail = await getJson<RouteDetail>(`/data/${entry.file}`);
  routeCache.set(entry.id, detail);
  return detail;
}

export function clearDataCache(): void {
  indexCache = null;
  routeCache.clear();
}
