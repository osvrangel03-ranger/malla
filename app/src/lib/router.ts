import { useEffect, useLayoutEffect, useState } from 'react';

export type AppRoute =
  | { name: 'explore' }
  | { name: 'home' }
  | { name: 'me' }
  | { name: 'profile'; id: string }
  | { name: 'post'; id: string }
  | { name: 'story'; id: string }
  | { name: 'marketplace' }
  | { name: 'routes'; id?: string }
  | { name: 'news' }
  | { name: 'login' }
  | { name: 'publish' }
  | { name: 'edit' }
  | { name: 'reports' }
  | { name: 'rules' };

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseHash(hash: string): AppRoute {
  const clean = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  const [section, rawId] = clean.split('/');
  const id = rawId ? decode(rawId) : '';

  switch (section) {
    case 'inicio':
    case 'grupos':
      return { name: 'home' };
    case 'perfil':
      return id ? { name: 'profile', id } : { name: 'me' };
    case 'publicacion':
      return id ? { name: 'post', id } : { name: 'explore' };
    case 'historia':
      return id ? { name: 'story', id } : { name: 'explore' };
    case 'marketplace':
      return { name: 'marketplace' };
    case 'rutas':
    // Direcciones de versiones anteriores: ahora todo vive en la misma pantalla.
    case 'bajada':
    case 'viaje':
    case 'mapa':
    case 'guardadas':
      return id ? { name: 'routes', id } : { name: 'routes' };
    case 'novedades':
      return { name: 'news' };
    case 'entrar':
      return { name: 'login' };
    case 'publicar':
      return { name: 'publish' };
    case 'editar':
      return { name: 'edit' };
    case 'reportes':
      return { name: 'reports' };
    case 'reglas':
      return { name: 'rules' };
    default:
      return { name: 'explore' };
  }
}

export function hrefFor(route: AppRoute): string {
  switch (route.name) {
    case 'explore':
      return '#/';
    case 'home':
      return '#/inicio';
    case 'me':
      return '#/perfil';
    case 'profile':
      return `#/perfil/${encodeURIComponent(route.id)}`;
    case 'post':
      return `#/publicacion/${encodeURIComponent(route.id)}`;
    case 'story':
      return `#/historia/${encodeURIComponent(route.id)}`;
    case 'marketplace':
      return '#/marketplace';
    case 'routes':
      return route.id ? `#/rutas/${encodeURIComponent(route.id)}` : '#/rutas';
    case 'news':
      return '#/novedades';
    case 'login':
      return '#/entrar';
    case 'publish':
      return '#/publicar';
    case 'edit':
      return '#/editar';
    case 'reports':
      return '#/reportes';
    case 'rules':
      return '#/reglas';
  }
}

// Cada entrada del historial guarda su profundidad: así "volver" nunca saca de la app y al
// regresar a una lista se conserva el punto donde iba la persona.
const readDepth = (): number | undefined => {
  const value = (window.history.state as { depth?: unknown } | null)?.depth;
  return typeof value === 'number' ? value : undefined;
};
const writeDepth = (value: number) => window.history.replaceState({ depth: value }, '');

let depth = readDepth() ?? 0;
const scrollByDepth = new Map<number, number>();

export function useAppRoute(): AppRoute {
  const [entry, setEntry] = useState(() => ({
    route: parseHash(window.location.hash),
    scroll: 0,
  }));

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    writeDepth(depth);
    const onHashChange = () => {
      const known = readDepth();
      depth = known ?? depth + 1;
      if (known === undefined) writeDepth(depth);
      setEntry({
        route: parseHash(window.location.hash),
        scroll: known === undefined ? 0 : scrollByDepth.get(depth) ?? 0,
      });
    };
    const onScroll = () => scrollByDepth.set(depth, window.scrollY);
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useLayoutEffect(() => {
    window.scrollTo({ top: entry.scroll, behavior: 'instant' });
  }, [entry]);

  return entry.route;
}

export function goBack(fallback: AppRoute): void {
  if (depth > 0) window.history.back();
  else window.location.replace(hrefFor(fallback));
}
