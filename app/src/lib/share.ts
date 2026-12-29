declare global {
  interface Window {
    /** Lo agrega la app de Android: su navegador interno no trae menú de compartir. */
    MallaAndroid?: {
      share(text: string): void;
      // Desde la 0.7.
      notices?(): 'off' | 'blocked' | 'on';
      startNotices?(server: string, key: string, device: string): void;
      stopNotices?(): string;
      clearNotices?(): void;
      openNoticeSettings?(): void;
    };
  }
}

/** Enlace a una pantalla, o null si esta copia de Malla no tiene una dirección pública. */
function publicUrl(hash: string): string | null {
  const { hostname, origin, pathname } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  return window.MallaAndroid || isLocal ? null : `${origin}${pathname}${hash}`;
}

/** Abre el menú de compartir del teléfono; si no hay, copia el texto. */
export async function share(text: string, hash = ''): Promise<'shared' | 'copied' | 'failed'> {
  const url = publicUrl(hash);
  const full = url ? `${text}\n${url}` : text;
  if (window.MallaAndroid) {
    window.MallaAndroid.share(full);
    return 'shared';
  }
  if (navigator.share) {
    try {
      await navigator.share(url ? { title: 'Malla', text, url } : { title: 'Malla', text });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'shared';
    }
  }
  try {
    await navigator.clipboard.writeText(full);
    return 'copied';
  } catch {
    return 'failed';
  }
}
