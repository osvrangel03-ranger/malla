import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { LatLng } from '../types';
import { expand, matcher, sound, toDoc } from './search';
import type { Doc } from './search';

// Buscador de colonias, lugares y calles. Los datos vienen dentro de la app (OpenStreetMap, ver
// scripts/places.mjs): lo que se escribe no sale del teléfono y funciona sin internet.

export type Place = { name: string; detail: string; point: LatLng };

type Row = [name: string, kind: 'c' | 'l' | 's', near: string, lat: number, lng: number];
type Entry = { row: Row; name: string; own: Doc; full: Doc };

const MAX_RESULTS = 25;
const KIND = { c: 'colonia', l: '', s: 'calle' };
let cache: Promise<Entry[]> | null = null;

export function loadPlaces(): Promise<Entry[]> {
  cache ??= fetch('/data/lugares.json')
    .then((response) => {
      if (!response.ok) throw new Error(`Buscador no disponible (${response.status})`);
      return response.json() as Promise<{ places: Row[] }>;
    })
    .then(({ places }) =>
      places.map((row) => ({
        row,
        name: sound(row[0]),
        own: toDoc(`${row[0]} ${KIND[row[1]]}`),
        full: toDoc(`${row[0]} ${KIND[row[1]]} ${row[2]}`),
      })),
    )
    .catch((error: unknown) => {
      cache = null;
      throw error;
    });
  return cache;
}

const toPlace = ({ row }: Entry): Place => ({
  name: row[0],
  detail: row[1] === 'c' ? 'Colonia o localidad' : row[2] ? `Cerca de ${row[2]}` : '',
  point: [row[3], row[4]],
});

function searchPlaces(entries: Entry[], query: string): Place[] {
  // La lista no trae ciudad ni número, y no todos saben si es colonia o calle: se busca también
  // sin eso ("walmart tampico", "hidalgo 3000", "colonia tolteca").
  const short = query
    .replace(/\b(tampico|(ciudad |cd\.? )?madero|altamira|tamaulipas)\b/gi, ' ')
    .replace(/^\s*(colonia|col|calle|avenida|av|fraccionamiento|fracc)\b\.?/i, ' ')
    .replace(/\s#?\d+\s*$/, ' ')
    .trim();
  const exact = matcher(expand(query));
  const loose = short && short !== query.trim() ? matcher(expand(short)) : null;
  const rate = (doc: Doc) => {
    const value = exact(doc);
    return value > 0.9 || !loose ? value : Math.max(value, loose(doc) * 0.9);
  };
  const text = sound(query);
  return entries
    .map((entry, position) => {
      const near = rate(entry.full);
      // Su nombre vale más que estar cerca de algo que se llama así.
      const value = near && Math.max(rate(entry.own), near * 0.7);
      const bonus = entry.name === text ? 0.4 : entry.name.startsWith(text) ? 0.2 : 0;
      return { entry, position, value: value && value + bonus };
    })
    .filter(({ value }) => value >= 0.4)
    // La lista ya viene ordenada: colonias, lugares y calles, del centro hacia afuera.
    .sort((a, b) => b.value - a.value || a.position - b.position)
    .slice(0, MAX_RESULTS)
    .map(({ entry }) => toPlace(entry));
}

/** Lugares para lo que se va escribiendo. */
export function usePlaces(query: string) {
  // La búsqueda se hace cuando el teclado da un respiro.
  const text = useDeferredValue(query.trim());
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const active = query.trim().length > 0;

  useEffect(() => {
    if (!active || entries) return;
    let alive = true;
    loadPlaces()
      .then((loaded) => {
        if (!alive) return;
        setEntries(loaded);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [active, entries]);

  const places = useMemo(() => (entries && text ? searchPlaces(entries, text) : []), [entries, text]);
  return { places, searching: active && !entries && !failed, failed };
}
