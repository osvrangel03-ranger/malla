import type { AppRoute } from '../lib/router';
import { hrefFor } from '../lib/router';
import { FeedIcon, GroupsIcon, ProfileIcon, RouteIcon, TagIcon } from './Icons';

export type TabName = 'feed' | 'groups' | 'routes' | 'marketplace' | 'profile';

const items: { name: TabName; label: string; href: string; Icon: typeof FeedIcon }[] = [
  { name: 'feed', label: 'Feed', href: hrefFor({ name: 'feed' }), Icon: FeedIcon },
  { name: 'groups', label: 'Grupos', href: hrefFor({ name: 'groups' }), Icon: GroupsIcon },
  { name: 'routes', label: 'Rutas', href: hrefFor({ name: 'routes' }), Icon: RouteIcon },
  { name: 'marketplace', label: 'Marketplace', href: hrefFor({ name: 'marketplace' }), Icon: TagIcon },
  { name: 'profile', label: 'Perfil', href: hrefFor({ name: 'profile' }), Icon: ProfileIcon },
];

export function BottomNav({ active }: { active: TabName }) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {items.map(({ name, label, href, Icon }) => {
        const isActive = name === active;
        return (
          <a
            key={name}
            className={`nav-item ${isActive ? 'is-active' : ''}`}
            href={href}
            aria-label={label}
            title={label}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={25} />
          </a>
        );
      })}
    </nav>
  );
}

export function activeTabFor(route: AppRoute): TabName {
  switch (route.name) {
    case 'feed':
    case 'groups':
    case 'marketplace':
    case 'profile':
      return route.name;
    default:
      return 'routes';
  }
}
