import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { RouteIndex } from './types';
import { clearDataCache, loadIndex } from './lib/data';
import { useOverlay } from './lib/useOverlay';
import { goBack, hrefFor, useAppRoute } from './lib/router';
import type { AppRoute } from './lib/router';
import type { Me } from './lib/api';
import { useSession } from './lib/session';
import { MALLA, STORIES } from './lib/social';
import { BottomNav } from './components/BottomNav';
import { Drawer } from './components/Drawer';
import { ChevronLeftIcon, MenuIcon, NewsIcon, OfficialIcon, RoutesIcon } from './components/Icons';
import { ErrorState, LoadingBlock, Missing } from './components/ui';
import { TransitView } from './views/TransitView';
import { NewsView } from './views/NewsView';
import { ExploreView, HomeView } from './views/FeedView';
import { MarketplaceView } from './views/MarketplaceView';
import { PostView } from './views/PostView';
import { MyProfileView, ProfileView } from './views/ProfileView';
import { EditProfileView, LoginView } from './views/AccountView';
import { PublishView } from './views/PublishView';
import { ReportsView } from './views/ReportsView';
import { RulesView } from './views/RulesView';
import { StoryView } from './views/StoryView';

const TITLES: Partial<Record<AppRoute['name'], string>> = {
  post: 'Publicación',
  marketplace: 'Marketplace',
  routes: 'Transporte',
  news: 'Novedades',
  login: 'Entrar',
  publish: 'Publicar',
  edit: 'Editar perfil',
  reports: 'Reportes',
  rules: 'Reglas y privacidad',
};

export function App() {
  const route = useAppRoute();
  const { me } = useSession();
  const [index, setIndex] = useState<RouteIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const routesMenu = useOverlay();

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

  const socialView = renderSocial(route);
  const isTransit = route.name === 'routes';
  const hasBack = ['profile', 'post', 'news', 'login', 'edit', 'reports', 'rules'].includes(
    route.name,
  );

  const title =
    route.name === 'me'
      ? me
        ? `@${me.handle}`
        : 'Perfil'
      : route.name === 'profile'
        ? `@${route.id}`
        : TITLES[route.name];
  const routeCount = index ? index.routes.length : null;

  if (route.name === 'story') {
    const stories = STORIES[route.id];
    if (stories) return <StoryView account={MALLA} stories={stories} />;
  }

  return (
    <div className={`app ${socialView ? '' : 'app--cards'}`}>
      <header className="topbar">
        {hasBack ? (
          <button
            type="button"
            className="topbar-button"
            aria-label="Volver"
            onClick={() => goBack({ name: 'explore' })}
          >
            <ChevronLeftIcon size={24} />
          </button>
        ) : (
          <button
            type="button"
            className="topbar-button"
            aria-label="Abrir menú de herramientas"
            aria-expanded={menuOpen}
            aria-controls="app-menu"
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon size={22} />
          </button>
        )}
        <div className="topbar-title">
          {title ? (
            <span>{title}</span>
          ) : (
            <a className="brand" href={hrefFor({ name: 'explore' })}>
              <span className="brand-name">malla</span>
              <span className="brand-dot" aria-hidden="true" />
            </a>
          )}
          {isTransit ? <small>Datos en revisión</small> : null}
        </div>
        {hasBack ? (
          route.name === 'profile' && route.id === MALLA.handle ? (
            <span className="topbar-button" role="img" aria-label="Cuenta oficial de Malla">
              <OfficialIcon size={24} />
            </span>
          ) : null
        ) : isTransit ? (
          <button
            type="button"
            className="topbar-button"
            aria-label="Ver todas las rutas"
            aria-expanded={routesMenu.open}
            aria-controls="routes-menu"
            disabled={!index}
            onClick={routesMenu.show}
          >
            <RoutesIcon size={28} />
          </button>
        ) : (
          <a
            className="topbar-button"
            href={hrefFor({ name: 'news' })}
            aria-label="Noticias y próximas actualizaciones"
            title="Noticias"
          >
            <NewsIcon size={24} />
          </a>
        )}
      </header>

      <main className="app-main">
        {socialView ? (
          socialView
        ) : route.name === 'marketplace' ? (
          <MarketplaceView />
        ) : route.name === 'news' ? (
          <NewsView />
        ) : route.name === 'rules' ? (
          <RulesView />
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
          <TransitView
            key={route.id}
            index={index}
            routeId={route.id ?? null}
            routesOpen={routesMenu.open}
            onCloseRoutes={routesMenu.hide}
          />
        ) : null}
      </main>

      {route.name === 'post' ? null : <BottomNav route={route} />}

      {menuOpen ? (
        <Drawer onClose={() => setMenuOpen(false)} routeCount={routeCount} />
      ) : null}
    </div>
  );
}

/** Pantallas que necesitan cuenta: si no hay sesión, muestran cómo entrar. */
function MembersOnly({ children }: { children: (me: Me) => ReactNode }) {
  const { me } = useSession();
  return me ? children(me) : <LoginView />;
}

function renderSocial(route: AppRoute) {
  switch (route.name) {
    case 'explore':
      return <ExploreView />;
    case 'home':
      return <HomeView />;
    case 'me':
      return <MyProfileView />;
    case 'profile':
      return <ProfileView key={route.id} handle={route.id} />;
    case 'post':
      return <PostView key={route.id} id={route.id} />;
    case 'login':
      return <LoginView />;
    case 'publish':
      return <MembersOnly>{(me) => <PublishView me={me} />}</MembersOnly>;
    case 'edit':
      return <MembersOnly>{(me) => <EditProfileView me={me} />}</MembersOnly>;
    case 'reports':
      return (
        <MembersOnly>{(me) => (me.is_moderator ? <ReportsView /> : <Missing />)}</MembersOnly>
      );
    case 'story':
      return <Missing />;
    default:
      return null;
  }
}
