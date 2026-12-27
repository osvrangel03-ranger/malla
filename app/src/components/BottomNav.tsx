import type { AppRoute } from '../lib/router';
import { hrefFor } from '../lib/router';
import { EyeIcon, HomeIcon, PlusIcon, ProfileIcon } from './Icons';

type TabName = 'home' | 'explore' | 'publish' | 'me';

const items: { name: TabName; label: string; Icon: typeof HomeIcon }[] = [
  { name: 'home', label: 'Tu gente', Icon: HomeIcon },
  { name: 'explore', label: 'Explorar', Icon: EyeIcon },
  { name: 'publish', label: 'Publicar', Icon: PlusIcon },
  { name: 'me', label: 'Perfil', Icon: ProfileIcon },
];

export function BottomNav({ route }: { route: AppRoute }) {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {items.map(({ name, label, Icon }) => {
        const isActive = name === route.name;
        return (
          <a
            key={name}
            className={`nav-item ${isActive ? 'is-active' : ''}`}
            href={hrefFor({ name })}
            aria-label={label}
            title={label}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => {
              if (isActive) window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <Icon size={27} />
          </a>
        );
      })}
    </nav>
  );
}
