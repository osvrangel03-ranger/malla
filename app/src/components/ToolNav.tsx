import type { AppRoute } from '../lib/router';
import { hrefFor } from '../lib/router';

export type ToolTab = 'list' | 'map' | 'saved' | 'news';

const items: { key: ToolTab; label: string; href: string }[] = [
  { key: 'list', label: 'Lista', href: hrefFor({ name: 'routes' }) },
  { key: 'map', label: 'Mapa', href: hrefFor({ name: 'map' }) },
  { key: 'saved', label: 'Guardadas', href: hrefFor({ name: 'saved' }) },
  { key: 'news', label: 'Novedades', href: hrefFor({ name: 'news' }) },
];

export function ToolNav({ active }: { active: ToolTab }) {
  return (
    <nav className="tool-nav" aria-label="Rutas de la zona">
      {items.map((item) => {
        const isActive = item.key === active;
        return (
          <a
            key={item.key}
            className={`tool-tab ${isActive ? 'is-active' : ''}`}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

export function toolTabFor(route: AppRoute): ToolTab | null {
  switch (route.name) {
    case 'routes':
    case 'detail':
    case 'dropoff':
      return 'list';
    case 'map':
      return 'map';
    case 'saved':
      return 'saved';
    case 'news':
      return 'news';
    default:
      return null;
  }
}
