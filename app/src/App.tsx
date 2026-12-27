import { useEffect, useState } from 'react';
import type { RouteIndex } from './types';
import { clearDataCache, loadIndex } from './lib/data';
import { useOverlay } from './lib/useOverlay';
import { goBack, hrefFor, useAppRoute } from './lib/router';
import type { AppRoute } from './lib/router';
import { accountOf, findAccount, findPost, ME, STORIES } from './lib/social';
import { BottomNav } from './components/BottomNav';
import { Drawer } from './components/Drawer';
import { ChevronLeftIcon, MenuIcon, NewsIcon, OfficialIcon, RoutesIcon } from './components/Icons';
import { ErrorState, LoadingBlock } from './components/ui';
import { TransitView } from './views/TransitView';
import { NewsView } from './views/NewsView';
import { ExploreView, HomeView } from './views/FeedView';
import { MarketplaceView } from './views/MarketplaceView';
import { PostView } from './views/PostView';
import { ProfileView } from './views/ProfileView';
import { StoryView } from './views/StoryView';

const TITLES: Partial<Record<AppRoute['name'], string>> = {
  post: 'Publicación',
  marketplace: 'Marketplace',
  routes: 'Transporte',
  news: 'Novedades',
};

export function App() {
  const route = useAppRoute();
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

  const account = route.name === 'profile' ? findAccount(route.id) : null;
  const post = route.name === 'post' ? findPost(route.id) : null;
  const socialView = renderSocial(route);
  const isTransit = route.name === 'routes';
  const hasBack = ['profile', 'post', 'news'].includes(route.name);

  const title =
    route.name === 'me'
      ? `@${accountOf(ME).handle}`
      : route.name === 'profile'
        ? account
          ? `@${account.handle}`
          : 'Perfil'
        : TITLES[route.name];
  const routeCount = index ? index.routes.length : null;

  if (route.name === 'story') {
    const stories = STORIES[route.id];
    if (stories) return <StoryView account={accountOf(route.id)} stories={stories} />;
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
          account?.kind === 'team' ? (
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

      {post ? null : <BottomNav route={route} />}

      {menuOpen ? (
        <Drawer onClose={() => setMenuOpen(false)} routeCount={routeCount} />
      ) : null}
    </div>
  );
}

function renderSocial(route: AppRoute) {
  switch (route.name) {
    case 'explore':
      return <ExploreView />;
    case 'home':
      return <HomeView />;
    case 'me':
      return <ProfileView account={accountOf(ME)} />;
    case 'profile': {
      const account = findAccount(route.id);
      return account ? <ProfileView key={account.id} account={account} /> : <Missing />;
    }
    case 'post': {
      const post = findPost(route.id);
      return post ? <PostView key={post.id} post={post} /> : <Missing />;
    }
    case 'story':
      return <Missing />;
    default:
      return null;
  }
}

function Missing() {
  return (
    <div className="view boot-view">
      <h1>Esto ya no está.</h1>
      <p className="muted">Puede que el enlace esté viejo.</p>
      <a className="button button-primary" href={hrefFor({ name: 'explore' })}>
        Ir a Explorar
      </a>
    </div>
  );
}
