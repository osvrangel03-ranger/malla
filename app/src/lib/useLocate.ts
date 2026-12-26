import { useState } from 'react';
import type { LatLng } from '../types';

/** Ubicación puntual, solo cuando la persona toca el botón. No se guarda ni se envía. */
export function useLocate(onFound: (point: LatLng) => void) {
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const locate = () => {
    if (!navigator.geolocation) {
      setMessage('Este navegador no permite usar la ubicación. Toca el mapa.');
      return;
    }
    setLocating(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        onFound([position.coords.latitude, position.coords.longitude]);
      },
      (error) => {
        setLocating(false);
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? 'No diste permiso de ubicación. Puedes tocar el mapa.'
            : error.code === error.TIMEOUT
              ? 'La ubicación tardó demasiado. Intenta otra vez o toca el mapa.'
              : 'No se pudo obtener tu ubicación. Toca el mapa.',
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  return { locate, locating, message, clearMessage: () => setMessage(null) };
}
