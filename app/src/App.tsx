import { useEffect, useState } from 'react';
import type { RouteIndex } from './types';
import { clearDataCache, loadIndex } from './lib/data';
import { hrefFor, useAppRoute } from './lib/router';
import { activeTabFor, BottomNav } from './components/BottomNav';
import { ToolNav, toolTabFor } from './components/ToolNav';
import { Drawer } from './components/Drawer';
import { ArrowLeftIcon, MenuIcon } from './components/Icons';
import { ErrorState, LoadingBlock } from './components/ui';
import { RoutesView } from './views/RoutesView';
import { RouteDetailView } from './views/RouteDetailView';
import { DropoffView } from './views/DropoffView';
import { MapView } from './views/MapView';
import { SavedView } from './views/SavedView';
import { NewsView } from './views/NewsView';
import { FeedView, GroupsView, MarketplaceView, ProfileView } from './views/SoonView';

export function App() {
  const route = useAppRoute();
  const [index, setIndex] = useState<RouteIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    setError(null);
    loadIndex()
      .then((data) => {
        if (alive) setIndex(data);
      })
      .catch((cause: unknown) => {
        if (alive) {
          setError(cause instanceof Error ? cause.message : 'No se pudieron cargar las rutas.');
        }
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  useEffect(() => {
    setMenuOpen(false);
  }, [route]);

  const retry = () => {
    clearDataCache();
    setIndex(null);
    setAttempt((value) => value + 1);
  };

  const isSocial =
    route.name === 'feed' ||
    route.name === 'groups' ||
    route.name === 'marketplace' ||
    route.name === 'profile';
  const isToolTab =
    route.name === 'routes' || route.name === 'map' || route.name === 'saved' || route.name === 'news';
  const isDetail = route.name === 'detail' || route.name === 'dropoff';
  const toolTab = toolTabFor(route);

  const entry =
    index && (route.name === 'detail' || route.name === 'dropoff')
      ? index.routes.find((item) => item.id === route.id) ?? null
      : null;

  const backHref =
    route.name === 'dropoff' && entry
      ? hrefFor({ name: 'detail', id: entry.id })
      : hrefFor({ name: 'routes' });
  const backLabel = route.name === 'dropoff' ? `Ruta ${entry?.shortName ?? ''}`.trim() : 'Rutas';

  const toolTitle = 'Rutas de la zona';

  const strip = isSocial ? 'Prototipo · en construcción' : 'Prototipo · datos en revisión';
  const routeCount = index ? index.routes.length : null;

  const socialView =
    route.name === 'groups' ? (
      <GroupsView />
    ) : route.name === 'marketplace' ? (
      <MarketplaceView />
    ) : route.name === 'profile' ? (
      <ProfileView />
    ) : (
      <FeedView index={index} />
    );

  return (
    <div className="app">
      <header className="topbar">
        {isDetail ? (
          <a className="topbar-back" href={backHref}>
            <ArrowLeftIcon size={20} />
            {backLabel}
          </a>
        ) : isToolTab ? (
          <a className="topbar-back" href={hrefFor({ name: 'feed' })}>
            <ArrowLeftIcon size={20} />
            {toolTitle}
          </a>
        ) : (
          <div className="topbar-left">
            <button
              type="button"
              className="menu-button"
              aria-label="Abrir menú de herramientas"
              aria-expanded={menuOpen}
              aria-controls="app-menu"
              onClick={() => setMenuOpen(true)}
            >
              <MenuIcon size={22} />
            </button>
            <a className="brand" href={hrefFor({ name: 'feed' })}>
              <span className="brand-name">malla</span>
              <span className="brand-dot" aria-hidden="true" />
            </a>
          </div>
        )}
        <span className="topbar-zone">ZMST</span>
      </header>
      <p className="prototype-strip">{strip}</p>
      {isToolTab && toolTab ? <ToolNav active={toolTab} /> : null}

      <main className="app-main">
        {isSocial ? (
          socialView
        ) : error ? (
          <div className="view boot-view">
            <ErrorState message={error} onRetry={retry} />
          </div>
        ) : !index ? (
          <div className="view boot-view" role="status" aria-label="Cargando rutas">
            <span className="boot-word">
              malla<span className="brand-dot" aria-hidden="true" />
            </span>
            <p className="boot-copy">Cargando las rutas</p>
            <LoadingBlock lines={2} />
          </div>
        ) : route.name === 'routes' ? (
          <RoutesView index={index} />
        ) : route.name === 'detail' ? (
          entry ? (
            <RouteDetailView entry={entry} />
          ) : (
            <NotFound />
          )
        ) : route.name === 'dropoff' ? (
          entry ? (
            <DropoffView entry={entry} />
          ) : (
            <NotFound />
          )
        ) : route.name === 'map' ? (
          <MapView index={index} />
        ) : route.name === 'saved' ? (
          <SavedView index={index} />
        ) : (
          <NewsView />
        )}
      </main>

      {!isDetail ? <BottomNav active={activeTabFor(route)} /> : null}

      {menuOpen ? (
        <Drawer onClose={() => setMenuOpen(false)} routeCount={routeCount} />
      ) : null}
    </div>
  );
}

function NotFound() {
  return (
    <div className="view boot-view">
      <h1>Esa ruta no está en el índice.</h1>
      <p className="muted">Puede que el enlace esté viejo o que la ruta haya cambiado de nombre.</p>
      <a className="button button-primary" href={hrefFor({ name: 'routes' })}>
        Volver a las rutas
      </a>
    </div>
  );
}
