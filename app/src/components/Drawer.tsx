import { useEffect, useRef } from 'react';
import type { AppRoute } from '../lib/router';
import { hrefFor } from '../lib/router';
import { useSession } from '../lib/session';
import { ZONE_NAME } from '../lib/zone';
import {
  ChevronRightIcon,
  CloseIcon,
  GroupIcon,
  InboxIcon,
  NewsIcon,
  PageIcon,
  PinIcon,
  RoutesIcon,
  ShieldIcon,
  StoreIcon,
} from './Icons';

type Tool = {
  route: AppRoute;
  name: string;
  description: string;
  Icon: typeof StoreIcon;
  badge?: number;
};

export function Drawer({ onClose, routeCount }: { onClose: () => void; routeCount: number | null }) {
  const { me } = useSession();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const tools: Tool[] = [
    {
      route: { name: 'routes' },
      name: 'Rutas Públicas',
      description: `${routeCount ? `${routeCount} rutas` : 'Las rutas'} en el mapa`,
      Icon: RoutesIcon,
    },
    {
      route: { name: 'marketplace' },
      name: 'Marketplace',
      description: 'Comprar y vender cerca de casa',
      Icon: StoreIcon,
    },
    {
      route: { name: 'pages' },
      name: 'Tus páginas',
      description: 'Tu negocio, colonia o proyecto',
      Icon: PageIcon,
    },
    {
      route: { name: 'groups' },
      name: 'Grupos',
      description: 'Tu colonia, tu equipo, tu gente',
      Icon: GroupIcon,
    },
  ];
  const contact: Tool[] = [
    {
      route: { name: 'news' },
      name: 'Notas de la app',
      description: 'Novedades de Malla, guías y preguntas',
      Icon: NewsIcon,
    },
    {
      route: { name: 'inbox' },
      name: 'Escribir a Malla',
      description: 'Ideas, dudas o una ruta que cambió',
      Icon: InboxIcon,
      badge: me?.unread,
    },
    ...(me?.is_moderator
      ? [
          {
            route: { name: 'admin' } as const,
            name: 'Administrar',
            description: 'Buzón, pioneros y reportes',
            Icon: ShieldIcon,
            badge: me.pending,
          },
        ]
      : []),
  ];

  const list = (items: Tool[]) => (
    <ul className="drawer-list">
      {items.map(({ route, name, description, Icon, badge }) => (
        <li key={name}>
          <a className="drawer-tool" href={hrefFor(route)} onClick={onClose}>
            <Icon size={24} />
            <span className="drawer-tool-text">
              <span className="drawer-tool-name">{name}</span>
              <span className="drawer-tool-desc">{description}</span>
            </span>
            {badge ? (
              <span className="badge" aria-label={`${badge} sin atender`}>
                {badge}
              </span>
            ) : (
              <ChevronRightIcon size={18} />
            )}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="drawer-layer">
      <button type="button" className="drawer-scrim" aria-label="Cerrar menú" onClick={onClose} />
      <aside
        id="app-menu"
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
      >
        <div className="drawer-head">
          <div>
            <span id="drawer-title" className="brand">
              <span className="brand-name">malla</span>
              <span className="brand-dot" aria-hidden="true" />
            </span>
            <a className="drawer-zone" href={hrefFor({ name: 'zone' })} onClick={onClose}>
              <PinIcon size={16} />
              <span className="sr-only">Estás en </span>
              {ZONE_NAME}
            </a>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="drawer-close"
            aria-label="Cerrar menú"
            onClick={onClose}
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="drawer-body">
          <p className="drawer-label">Atajos</p>
          {list(tools)}
          <p className="drawer-label drawer-label--next">Malla</p>
          {list(contact)}
        </div>

        <div className="drawer-foot">
          <p>
            <a href={hrefFor({ name: 'news', id: 'preguntas' })} onClick={onClose}>
              Preguntas frecuentes
            </a>
          </p>
          <p>
            <a href={hrefFor({ name: 'rules' })} onClick={onClose}>
              Reglas y privacidad
            </a>
          </p>
          <p className="drawer-version">Sin anuncios. Beta 0.6</p>
        </div>
      </aside>
    </div>
  );
}
