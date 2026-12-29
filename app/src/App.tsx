import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { RouteIndex } from './types';
import { clearDataCache, loadIndex } from './lib/data';
import { useOverlay } from './lib/useOverlay';
import { goBack, hrefFor, useAppRoute } from './lib/router';
import type { AppRoute } from './lib/router';
import type { Me } from './lib/api';
import { useSession } from './lib/session';
import { useZone } from './lib/zone';
import { BottomNav } from './components/BottomNav';
import { Flash } from './components/Flash';
import { Drawer } from './components/Drawer';
import { BellIcon, ChevronLeftIcon, MenuIcon, RoutesIcon, SearchIcon } from './components/Icons';
import { UpdateBanner } from './components/UpdateBanner';
import { ErrorState, LoadingBlock, Missing } from './components/ui';
import { TransitView } from './views/TransitView';
import { NewsView } from './views/NewsView';
import { ExploreView, HomeView } from './views/FeedView';
import { MarketplaceView } from './views/MarketplaceView';
import { PagesView } from './views/PagesView';
import { PostView } from './views/PostView';
import { MyProfileView, ProfileView } from './views/ProfileView';
import { EditProfileView, LoginView, NewPageView } from './views/AccountView';
import { CreateView } from './views/CreateView';
import { EditGroupView, GroupForm, GroupsView, GroupView } from './views/GroupsView';
import { AdminView, ChatView } from './views/InboxView';
import { NoticesView } from './views/NoticesView';
import { ListingView } from './views/ListingView';
import { NewStoryView } from './views/NewStoryView';
import { PublishView } from './views/PublishView';
import { EditListingView, SellView } from './views/SellView';
import { ReportsView } from './views/ReportsView';
import { RulesView } from './views/RulesView';
import { SearchView } from './views/SearchView';
import { StoryView } from './views/StoryView';
import { PioneerView, ZoneGate, ZoneView } from './views/ZoneView';

const TITLES: Partial<Record<AppRoute['name'], string>> = {
  post: 'Publicación',
  newStory: 'Nueva historia',
  create: 'Crear',
  publish: 'Publicar',
  edit: 'Editar',
  explore: 'Explorar',
  search: 'Buscar',
  pages: 'Tus páginas',
  newPage: 'Nueva página',
  groups: 'Grupos',
  group: 'Grupo',
  newGroup: 'Nuevo grupo',
  editGroup: 'Editar grupo',
  marketplace: 'Marketplace',
  listing: 'Marketplace',
  sell: 'Vender',
  editListing: 'Editar artículo',
  routes: 'Rutas Públicas',
  news: 'Notas de la app',
  login: 'Entrar',
  notices: 'Avisos',
  inbox: 'Malla',
  chat: 'Buzón',
  admin: 'Administrar',
  reports: 'Reportes',
  rules: 'Reglas y privacidad',
  zone: 'Tu zona',
  pioneer: 'Pioneros',
};

/** Pantallas principales: abren el menú. Las demás tienen botón para volver. */
const MAIN: ReadonlySet<string> = new Set(['explore', 'home', 'me', 'marketplace', 'pages', 'groups', 'routes']);
/** Aquí la barra de abajo es para escribir. */
const WRITING: ReadonlySet<string> = new Set(['post', 'listing', 'inbox', 'chat']);
/** Tarjetas blancas sobre gris. */
const CARDS: ReadonlySet<string> = new Set([
  'create', 'search', 'pages', 'groups', 'routes', 'news', 'admin', 'reports', 'rules', 'zone', 'notices', 'inbox', 'chat',
]);
/** Lo que se puede abrir sin estar en la zona. */
const ANYWHERE: ReadonlySet<string> = new Set(['login', 'rules', 'pioneer', 'inbox', 'news']);

export function App() {
  const route = useAppRoute();
  const { me } = useSession();
  const { place } = useZone();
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
  const hasBack = !MAIN.has(route.name);
  const notices = (me?.unread ?? 0) + (me?.pending ?? 0);

  const title =
    route.name === 'me'
      ? me
        ? `@${me.handle}`
        : 'Perfil'
      : route.name === 'profile'
        ? `@${route.id}`
        : TITLES[route.name];
  const routeCount = index ? index.routes.length : null;

  const isInside = place === 'inside';
  if (!isInside && !ANYWHERE.has(route.name)) return <ZoneGate />;
  if (route.name === 'story') return <StoryView key={route.id} handle={route.id} />;

  return (
    <div className={`app ${CARDS.has(route.name) ? 'app--cards' : ''}`}>
      <header className="topbar">
        {hasBack ? (
          <button
            type="button"
            className="topbar-button"
            aria-label="Volver"
            onClick={() => goBack({ name: 'home' })}
          >
            <ChevronLeftIcon size={24} />
          </button>
        ) : (
          <button
            type="button"
            className="topbar-button"
            aria-label="Abrir menú"
            aria-expanded={menuOpen}
            aria-controls="app-menu"
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon size={22} />
            {notices ? <span className="notice-dot" aria-label="Tienes avisos" /> : null}
          </button>
        )}
        <div className="topbar-title">
          {title ? (
            <span>{title}</span>
          ) : (
            <a className="brand" href={hrefFor({ name: 'home' })}>
              <span className="brand-name">malla</span>
              <span className="brand-dot" aria-hidden="true" />
            </a>
          )}
          {isTransit ? <small>Datos en revisión</small> : null}
        </div>
        {hasBack ? null : isTransit ? (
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
          <div className="topbar-end">
            {me ? (
              <a
                className="topbar-button"
                href={hrefFor({ name: 'notices' })}
                aria-label={me.notices ? `Avisos: ${me.notices} sin ver` : 'Avisos'}
                title="Avisos"
              >
                <BellIcon size={24} />
                {me.notices ? (
                  <span className="badge topbar-badge" aria-hidden="true">
                    {me.notices > 99 ? '99+' : me.notices}
                  </span>
                ) : null}
              </a>
            ) : null}
            <a
              className="topbar-button"
              href={hrefFor({ name: 'search' })}
              aria-label="Buscar personas, publicaciones y lugares"
              title="Buscar"
            >
              <SearchIcon size={25} />
            </a>
          </div>
        )}
      </header>
      <UpdateBanner />

      <main className="app-main">
        {socialView ? (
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
          <TransitView
            key={route.id}
            index={index}
            routeId={route.id ?? null}
            routesOpen={routesMenu.open}
            onCloseRoutes={routesMenu.hide}
          />
        ) : null}
      </main>

      <Flash />
      {WRITING.has(route.name) || !isInside ? null : <BottomNav route={route} />}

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
  const members = (view: (me: Me) => ReactNode) => <MembersOnly>{view}</MembersOnly>;
  const moderators = (view: (me: Me) => ReactNode) =>
    members((me) => (me.is_moderator ? view(me) : <Missing />));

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
    case 'create':
      return members(() => <CreateView />);
    case 'publish':
      return members((me) => <PublishView key={route.id} me={me} target={route.id} />);
    case 'newStory':
      return members((me) => <NewStoryView key={route.id} me={me} handle={route.id} />);
    case 'edit':
      return members((me) => <EditProfileView key={route.id} me={me} handle={route.id} />);
    case 'newPage':
      return members(() => <NewPageView />);
    case 'search':
      return <SearchView initial={route.id} />;
    case 'pages':
      return members(() => <PagesView />);
    case 'groups':
      return <GroupsView />;
    case 'group':
      return <GroupView key={route.id} id={route.id} />;
    case 'newGroup':
      return members(() => <GroupForm />);
    case 'editGroup':
      return members(() => <EditGroupView id={route.id} />);
    case 'marketplace':
      return <MarketplaceView key={route.id} section={route.id} />;
    case 'listing':
      return <ListingView key={route.id} id={route.id} />;
    case 'sell':
      return members((me) => <SellView me={me} />);
    case 'editListing':
      return members((me) => <EditListingView me={me} id={route.id} />);
    case 'news':
      return <NewsView tab={route.id} />;
    case 'rules':
      return <RulesView />;
    case 'notices':
      return members((me) => <NoticesView me={me} />);
    case 'inbox':
      return members(() => <ChatView />);
    case 'chat':
      return moderators(() => <ChatView key={route.id} userId={route.id} />);
    case 'admin':
      return moderators((me) => <AdminView me={me} />);
    case 'reports':
      return moderators(() => <ReportsView />);
    case 'zone':
      return <ZoneView />;
    case 'pioneer':
      return <PioneerView />;
    default:
      return null;
  }
}
