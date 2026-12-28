import { useState } from 'react';
import type { LatLng } from '../types';

/** Ubicación puntual, al abrir Rutas Públicas o al tocar el botón. No se guarda ni se envía. */
export function useLocate() {
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const locate = (onFound: (point: LatLng) => void) => {
    if (!navigator.geolocation) {
      setMessage('Aquí no se puede usar tu ubicación. Escribe de dónde sales.');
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
            ? 'Sin permiso de ubicación. Escribe de dónde sales.'
            : error.code === error.TIMEOUT
              ? 'La ubicación tardó demasiado. Escribe de dónde sales.'
              : 'No encontré tu ubicación. Escribe de dónde sales.',
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  return { locate, locating, message, clearMessage: () => setMessage(null) };
}
