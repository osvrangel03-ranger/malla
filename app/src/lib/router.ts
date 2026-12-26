import { useEffect, useState } from 'react';

export type AppRoute =
  | { name: 'feed' }
  | { name: 'groups' }
  | { name: 'marketplace' }
  | { name: 'profile' }
  | { name: 'routes' }
  | { name: 'detail'; id: string }
  | { name: 'dropoff'; id: string }
  | { name: 'map' }
  | { name: 'trip' }
  | { name: 'saved' }
  | { name: 'news' };

export function parseHash(hash: string): AppRoute {
  const clean = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  if (!clean) return { name: 'feed' };

  const [section, rawId] = clean.split('/');
  const id = rawId ? decodeURIComponent(rawId) : '';

  switch (section) {
    case 'grupos':
      return { name: 'groups' };
    case 'marketplace':
      return { name: 'marketplace' };
    case 'perfil':
      return { name: 'profile' };
    case 'rutas':
      return id ? { name: 'detail', id } : { name: 'routes' };
    case 'bajada':
      return id ? { name: 'dropoff', id } : { name: 'routes' };
    case 'viaje':
      return { name: 'trip' };
    case 'mapa':
      return { name: 'map' };
    case 'guardadas':
      return { name: 'saved' };
    case 'novedades':
      return { name: 'news' };
    default:
      return { name: 'feed' };
  }
}

export function toHash(route: AppRoute): string {
  switch (route.name) {
    case 'groups':
      return '#/grupos';
    case 'marketplace':
      return '#/marketplace';
    case 'profile':
      return '#/perfil';
    case 'detail':
      return `#/rutas/${encodeURIComponent(route.id)}`;
    case 'dropoff':
      return `#/bajada/${encodeURIComponent(route.id)}`;
    case 'trip':
      return '#/viaje';
    case 'map':
      return '#/mapa';
    case 'saved':
      return '#/guardadas';
    case 'news':
      return '#/novedades';
    case 'routes':
      return '#/rutas';
    default:
      return '#/';
  }
}

export function useAppRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route]);

  return route;
}

export function navigate(route: AppRoute): void {
  const hash = toHash(route);
  if (window.location.hash === hash) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  window.location.hash = hash;
}

export function hrefFor(route: AppRoute): string {
  return toHash(route);
}
