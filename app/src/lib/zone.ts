import { createStore } from './store';

// Malla funciona por zona. La revisión se hace en el teléfono: las coordenadas no se guardan ni
// se envían, solo se recuerda si la persona está dentro o fuera.
export const ZONE_CITIES = ['Tampico', 'Ciudad Madero', 'Altamira'];
export const ZONE_NAME = ZONE_CITIES.join(' · ');

/** Rectángulo con margen alrededor de las tres ciudades y sus rutas. */
const BOUNDS = { south: 22.1, north: 22.66, west: -98.25, east: -97.72 };
const STORAGE_KEY = 'malla:zona:v1';

type ZoneState = {
  place: 'unknown' | 'inside' | 'outside';
  checking: boolean;
  error: string | null;
};

function read(): ZoneState['place'] {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'inside' || saved === 'outside' ? saved : 'unknown';
  } catch {
    return 'unknown';
  }
}

const store = createStore<ZoneState>({ place: read(), checking: false, error: null });
export const useZone = store.use;

export function setZone(place: 'inside' | 'outside'): void {
  store.set({ place, checking: false, error: null });
  try {
    window.localStorage.setItem(STORAGE_KEY, place);
  } catch {
    // Sin localStorage se vuelve a preguntar la próxima vez.
  }
}

export function checkZone(): void {
  if (!navigator.geolocation) {
    store.set({ error: 'Este teléfono no puede dar tu ubicación.' });
    return;
  }
  store.set({ checking: true, error: null });
  navigator.geolocation.getCurrentPosition(
    ({ coords: { latitude, longitude } }) =>
      setZone(
        latitude > BOUNDS.south &&
          latitude < BOUNDS.north &&
          longitude > BOUNDS.west &&
          longitude < BOUNDS.east
          ? 'inside'
          : 'outside',
      ),
    (error) =>
      store.set({
        checking: false,
        error:
          error.code === error.PERMISSION_DENIED
            ? 'No diste permiso de ubicación. Puedes activarlo en los ajustes del teléfono.'
            : 'No encontré tu ubicación. Revisa que esté encendida e inténtalo otra vez.',
      }),
    { enableHighAccuracy: false, timeout: 15_000, maximumAge: 600_000 },
  );
}

/** Abre Google Maps en el punto exacto, si lo hay, o buscando el nombre dentro de la zona. */
export function mapsUrl(place: string, point?: { lat: number; lng: number } | null): string {
  const near = /tampico|madero|altamira/i.test(place) ? 'Tamaulipas' : 'Tampico, Tamaulipas';
  const query = point ? `${point.lat},${point.lng}` : `${place}, ${near}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
