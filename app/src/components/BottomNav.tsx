import type { AppRoute } from '../lib/router';
import { hrefFor } from '../lib/router';
import { FeedIcon, GroupsIcon, ProfileIcon, TagIcon } from './Icons';

export type TabName = 'feed' | 'groups' | 'marketplace' | 'profile';

type BottomNavProps = {
  active?: TabName;
};

const items: { name: TabName; label: string; href: string }[] = [
  { name: 'feed', label: 'Feed', href: hrefFor({ name: 'feed' }) },
  { name: 'groups', label: 'Grupos', href: hrefFor({ name: 'groups' }) },
  { name: 'marketplace', label: 'Marketplace', href: hrefFor({ name: 'marketplace' }) },
  { name: 'profile', label: 'Perfil', href: hrefFor({ name: 'profile' }) },
];

function NavIcon({ name }: { name: TabName }) {
  switch (name) {
    case 'groups':
      return <GroupsIcon size={22} />;
    case 'marketplace':
      return <TagIcon size={22} />;
    case 'profile':
      return <ProfileIcon size={22} />;
    default:
      return <FeedIcon size={22} />;
  }
}

export function BottomNav({ active }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {items.map((item) => {
        const isActive = item.name === active;
        return (
          <a
            key={item.name}
            className={`nav-item ${isActive ? 'is-active' : ''}`}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
          >
            <NavIcon name={item.name} />
            <span className="nav-label">{item.label}</span>
          </a>
        );
      })}
    </nav>
  );
}

export function activeTabFor(route: AppRoute): TabName | undefined {
  switch (route.name) {
    case 'feed':
    case 'groups':
    case 'marketplace':
    case 'profile':
      return route.name;
    default:
      return undefined;
  }
}
