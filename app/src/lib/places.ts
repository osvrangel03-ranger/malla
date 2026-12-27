import type { LatLng } from '../types';
import { normalizeText } from './format';

// Buscador de colonias, lugares y calles. Los datos vienen dentro de la app
// (OpenStreetMap, ver scripts/places.mjs): lo que se escribe no sale del teléfono.

export type Place = { name: string; detail: string; point: LatLng };

type Row = [name: string, kind: 'c' | 'l' | 's', near: string, lat: number, lng: number];
type Entry = { row: Row; text: string };

const MAX_RESULTS = 25;
let cache: Promise<Entry[]> | null = null;

export function loadPlaces(): Promise<Entry[]> {
  cache ??= fetch('/data/lugares.json')
    .then((response) => {
      if (!response.ok) throw new Error(`Buscador no disponible (${response.status})`);
      return response.json() as Promise<{ places: Row[] }>;
    })
    .then(({ places }) => places.map((row) => ({ row, text: normalizeText(row[0]) })))
    .catch((error: unknown) => {
      cache = null;
      throw error;
    });
  return cache;
}

/** Cada palabra debe empezar alguna palabra del nombre: "hosp mad" encuentra el hospital. */
export function searchPlaces(entries: Entry[], query: string): Place[] {
  const text = normalizeText(query);
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return entries
    .filter(({ text: name }) => words.every((word) => ` ${name}`.includes(` ${word}`)))
    .map((entry, position) => ({
      entry,
      // La lista ya viene ordenada: colonias, lugares y calles, del centro hacia afuera.
      rank: position + (entry.text === text ? -2e5 : entry.text.startsWith(text) ? -1e5 : 0),
    }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_RESULTS)
    .map(({ entry: { row } }) => ({
      name: row[0],
      detail: row[1] === 'c' ? 'Colonia o localidad' : row[2] ? `Cerca de ${row[2]}` : '',
      point: [row[3], row[4]],
    }));
}
