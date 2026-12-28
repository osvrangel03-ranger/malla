import { useEffect, useLayoutEffect, useState } from 'react';

// Cada pantalla y su dirección. `id` es lo que va después: #/perfil/ana
const PATHS = {
  explore: '',
  home: 'inicio',
  me: 'perfil',
  profile: 'perfil',
  post: 'publicacion',
  story: 'historia',
  newStory: 'nueva-historia',
  create: 'crear',
  publish: 'publicar',
  edit: 'editar',
  newPage: 'crear-pagina',
  groups: 'grupos',
  group: 'grupo',
  newGroup: 'crear-grupo',
  editGroup: 'editar-grupo',
  marketplace: 'marketplace',
  listing: 'articulo',
  sell: 'vender',
  editListing: 'editar-articulo',
  routes: 'rutas',
  news: 'novedades',
  login: 'entrar',
  inbox: 'buzon',
  chat: 'conversacion',
  admin: 'administrar',
  reports: 'reportes',
  rules: 'reglas',
  zone: 'zona',
  pioneer: 'pionero',
} as const;

type RouteName = keyof typeof PATHS;
/** Sin su dato, estas pantallas no tienen qué mostrar. */
type WithId =
  | 'profile'
  | 'post'
  | 'story'
  | 'group'
  | 'editGroup'
  | 'listing'
  | 'editListing'
  | 'chat';
type OptionalId = 'routes' | 'publish' | 'newStory' | 'edit' | 'news' | 'marketplace';
export type AppRoute =
  | { [Name in WithId]: { name: Name; id: string } }[WithId]
  | { [Name in OptionalId]: { name: Name; id?: string } }[OptionalId]
  | { name: Exclude<RouteName, WithId | OptionalId> };

const NEEDS_ID: ReadonlySet<string> = new Set<WithId>([
  'profile', 'post', 'story', 'group', 'editGroup', 'listing', 'editListing', 'chat',
]);
// Direcciones de versiones anteriores.
const OLD: Record<string, RouteName> = {
  bajada: 'routes', viaje: 'routes', mapa: 'routes', guardadas: 'routes',
};
const names = Object.keys(PATHS) as RouteName[];

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseHash(hash: string): AppRoute {
  const clean = hash.replace(/^#\/?/, '').replace(/\/+$/, '');
  const [section = '', rawId] = clean.split('/');
  const id = rawId ? decode(rawId) : '';
  const name =
    OLD[section] ??
    names.find((item) => PATHS[item] === section && NEEDS_ID.has(item) === Boolean(id)) ??
    names.find((item) => PATHS[item] === section && !NEEDS_ID.has(item)) ??
    'explore';
  return (id ? { name, id } : { name }) as AppRoute;
}

export function hrefFor(route: AppRoute): string {
  const id = 'id' in route && route.id ? `/${encodeURIComponent(route.id)}` : '';
  return `#/${PATHS[route.name]}${id}`;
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
