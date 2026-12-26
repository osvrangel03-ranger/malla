import { useEffect, useState } from 'react';
import type { LatLng } from '../types';
import { streetAt } from './streets';
import type { StreetInfo } from './streets';

/** Calle en un punto del trazado; null mientras se busca o si no se pudo saber. */
export function useStreet(point: LatLng | null, direction: number | null): StreetInfo | null {
  const [street, setStreet] = useState<StreetInfo | null>(null);
  const lat = point?.[0];
  const lng = point?.[1];

  useEffect(() => {
    let alive = true;
    setStreet(null);
    if (lat === undefined || lng === undefined) return;
    streetAt([lat, lng], direction)
      .then((found) => {
        if (alive) setStreet(found);
      })
      .catch(() => {
        // Sin conexión no hay nombre de calle; la vista ya tiene un texto para eso.
      });
    return () => {
      alive = false;
    };
  }, [lat, lng, direction]);

  return street;
}

export function streetText(street: StreetInfo): string {
  return street.cross ? `${street.name}, cerca de ${street.cross}` : street.name;
}
