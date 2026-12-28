import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { preparePhoto } from '../lib/photo';
import type { Photo } from '../lib/photo';

type PhotoInputProps = {
  label: string;
  className?: string;
  /** Lado máximo si debe recortarse cuadrada. */
  square?: number;
  onPhoto: (photo: Photo) => void;
  onError: (message: string) => void;
  children: ReactNode;
};

/** Abre la galería y entrega la foto ya reducida y sin su ubicación oculta. */
export function PhotoInput({ label, className, square, onPhoto, onError, children }: PhotoInputProps) {
  return (
    <label className={className}>
      {children}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={label}
        onChange={async (event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          // Permite volver a elegir la misma foto.
          input.value = '';
          if (!file) return;
          onError('');
          try {
            onPhoto(await preparePhoto(file, square));
          } catch {
            onError('No se pudo abrir esa foto. Prueba con otra.');
          }
        }}
      />
    </label>
  );
}

/** Dirección temporal para ver una foto antes de subirla. */
export function usePreview(photo: Photo | null): string {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!photo) return setPreview('');
    const url = URL.createObjectURL(photo.blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return preview;
}
