import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { LatLng } from '../types';
import { haversine } from './geo';
import { expand, matcher, sound, toDoc } from './search';
import type { Doc } from './search';

// Buscador de lugares en dos pasos: primero lo que viene dentro de la app (OpenStreetMap, ver
// scripts/places.mjs), que sale al instante y sin internet; luego Photon, el buscador en línea de
// OpenStreetMap, que conoce más negocios, calles y números. No se usa Google: sus condiciones
// prohíben mostrar sus lugares sobre un mapa que no sea el suyo.

export type Place = { name: string; detail: string; point: LatLng };

type Row = [name: string, kind: 'c' | 'l' | 's', near: string, lat: number, lng: number];
type Entry = { row: Row; name: string; own: Doc; full: Doc };

const MAX_RESULTS = 25;
const KIND = { c: 'colonia', l: '', s: 'calle' };
const CENTER: LatLng = [22.2555, -97.8686];
const AREA = { south: 22.17, west: -98.16, north: 22.56, east: -97.76 };
const POSTAL_CODE = /(?:^|\D)(\d{5})(?:\D|$)/;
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

export function searchPlaces(entries: Entry[], query: string): Place[] {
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

/** `names`: colonias de un código postal, aunque no se sepa dónde están. */
type Answer = { places: Place[]; names: string[] };
type Feature = {
  geometry: { coordinates: [lng: number, lat: number] };
  properties: Record<string, string | undefined>;
};

async function photon(query: string, signal: AbortSignal): Promise<Feature[]> {
  const params = new URLSearchParams({
    q: query.slice(0, 100),
    limit: '15',
    lat: String(CENTER[0]),
    lon: String(CENTER[1]),
    bbox: [AREA.west, AREA.south, AREA.east, AREA.north].join(),
  });
  const response = await fetch(`https://photon.komoot.io/api?${params}`, { signal });
  if (!response.ok) throw new Error(`Photon ${response.status}`);
  return ((await response.json()) as { features: Feature[] }).features;
}

const pointOf = ({ geometry: { coordinates } }: Feature): LatLng => [coordinates[1], coordinates[0]];

async function searchOnline(query: string, signal: AbortSignal): Promise<Answer> {
  const found = await photon(query, signal);
  const places = found.flatMap((feature) => {
    const { name, street, housenumber, district, city, osm_value: kind } = feature.properties;
    const address = [street, housenumber].filter(Boolean).join(' ');
    const title = name ?? address;
    // Aquí no hay paradas: los paraderos del mapa no se ofrecen como lugar.
    if (!title || kind === 'bus_stop' || kind === 'postcode') return [];
    const detail = [name ? address : '', district, city].filter(Boolean).join(', ');
    return [{ name: title, detail, point: pointOf(feature) }];
  });
  return { places, names: [] };
}

/** Colonias de un código postal. El servicio sabe los nombres; el punto lo pone nuestra lista. */
export async function searchCode(code: string, entries: Entry[], signal: AbortSignal): Promise<Answer> {
  const response = await fetch(`https://api.zippopotam.us/mx/${code}`, { signal });
  if (response.status === 404) return { places: [], names: [] };
  if (!response.ok) throw new Error(`Códigos postales ${response.status}`);
  const names = ((await response.json()) as { places?: { 'place name': string }[] }).places?.map(
    (place) => place['place name'],
  ) ?? [];
  const wanted = new Set(names.map(bare));
  const places = entries
    .filter(({ row }) => row[1] === 'c' && wanted.has(bare(row[0])))
    .map((entry) => ({ ...toPlace(entry), detail: `Colonia, C.P. ${code}` }));
  return { places, names };
}

/** Nombre de una colonia sin lo que cada mapa escribe distinto. */
const bare = (name: string) =>
  sound(name)
    .replace(sound('tampico'), ' ')
    .replace(/\b(kolonia|kol|sona|frak?sionamiento|frak|unidad abitasional|de|del|la|las|los|el)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Quita lo repetido: el mismo nombre a menos de 250 m es el mismo lugar. */
function merge(lists: Place[][]): Place[] {
  const kept: (Place & { key: string })[] = [];
  for (const place of lists.flat()) {
    const key = sound(place.name);
    if (!kept.some((other) => other.key === key && haversine(other.point, place.point) < 250))
      kept.push({ ...place, key });
  }
  return kept.slice(0, 40).map(({ key: _key, ...place }) => place);
}

const answers = new Map<string, Answer>();

/** Lugares para lo que se va escribiendo. `searching`: falta la respuesta en línea. */
export function usePlaces(query: string) {
  const text = query.trim();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [online, setOnline] = useState<(Answer & { text: string; failed: boolean }) | null>(null);
  const active = text.length > 0;

  useEffect(() => {
    if (!active || entries) return;
    let alive = true;
    loadPlaces()
      .catch(() => [])
      .then((loaded) => alive && setEntries(loaded));
    return () => {
      alive = false;
    };
  }, [active, entries]);

  const code = POSTAL_CODE.exec(text)?.[1]?.replace(/^(?!89)\d+$/, '') || null;
  const wantsOnline = text.length >= 3;
  useEffect(() => {
    if (!wantsOnline || !entries) return;
    const saved = answers.get(text);
    if (saved) return setOnline({ ...saved, text, failed: false });
    const control = new AbortController();
    const timer = window.setTimeout(async () => {
      const limit = window.setTimeout(() => control.abort('tarde'), 6000);
      try {
        const answer = await (code
          ? searchCode(code, entries, control.signal)
          : searchOnline(text, control.signal));
        answers.set(text, answer);
        setOnline({ ...answer, text, failed: false });
      } catch {
        // Si se canceló porque siguió escribiendo, ya no importa.
        if (!control.signal.aborted || control.signal.reason === 'tarde')
          setOnline({ text, places: [], names: [], failed: true });
      } finally {
        window.clearTimeout(limit);
      }
    }, 400);
    return () => {
      window.clearTimeout(timer);
      control.abort('otra');
    };
  }, [text, code, wantsOnline, entries]);

  // La búsqueda local se hace cuando el teclado da un respiro.
  const calm = useDeferredValue(text);
  const local = useMemo(
    () => (entries && calm && !POSTAL_CODE.test(calm) ? searchPlaces(entries, calm) : []),
    [entries, calm],
  );
  const answer = online?.text === text ? online : null;
  const places = useMemo(() => merge([local.slice(0, 12), answer?.places ?? [], local.slice(12)]), [local, answer]);
  return {
    places,
    searching: active && (!entries || (wantsOnline && !answer)),
    offline: answer?.failed ?? false,
    /** Para decir qué colonias son cuando ninguna se pudo ubicar. */
    hint:
      code && answer?.names.length && !places.length
        ? `El ${code} es de ${answer.names.slice(0, 4).join(', ')}. No tengo su punto exacto: escribe una calle o un negocio de ahí.`
        : null,
  };
}
