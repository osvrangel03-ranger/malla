import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { RouteIndexEntry } from '../types';
import { getGroups, getListings, searchPeople, searchPosts } from '../lib/api';
import type { FoundPerson, Listing } from '../lib/api';
import { routeColor } from '../lib/colors';
import { loadIndex } from '../lib/data';
import { formatPrice } from '../lib/market';
import { usePlaces } from '../lib/places';
import type { Place } from '../lib/places';
import { hrefFor, tripTo } from '../lib/router';
import { findRoutes } from '../lib/routeSearch';
import { expand } from '../lib/search';
import type { Group, Post } from '../lib/social';
import { explain, photoUrl } from '../lib/supabase';
import { mapsUrl } from '../lib/zone';
import { Avatar, Verified } from '../components/Avatar';
import {
  ChevronRightIcon, CloseIcon, CommentIcon, GroupIcon, PinIcon, SearchIcon,
} from '../components/Icons';
import { ErrorState, LoadingBlock } from '../components/ui';

type Found = { people: FoundPerson[]; posts: Post[]; listings: Listing[]; groups: Group[] };
const NOTHING: Found = { people: [], posts: [], listings: [], groups: [] };
const TABS = {
  all: 'Todo',
  people: 'Cuentas',
  posts: 'Publicaciones',
  places: 'Lugares',
  listings: 'Marketplace',
  groups: 'Grupos',
  routes: 'Rutas',
};
type Tab = keyof typeof TABS;
const PREVIEW = 4;
const RECENT_KEY = 'malla:busquedas:v1';
const MAX_RECENT = 8;

// Al volver de un resultado, la búsqueda sigue como estaba.
const answers = new Map<string, { at: number; found: Found }>();
const FRESH_MS = 60_000;
let lastTab: Tab = 'all';

function readRecent(): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}
function saveRecent(list: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // Sin localStorage no se recuerdan.
  }
}

/** La lupa: personas, publicaciones, lugares, artículos, grupos y rutas en una sola búsqueda. */
export function SearchView({ initial = '' }: { initial?: string }) {
  const [query, setQuery] = useState(initial);
  const [tab, setTab] = useState<Tab>(initial ? lastTab : 'all');
  const [recent, setRecent] = useState(readRecent);
  const [routes, setRoutes] = useState<RouteIndexEntry[]>([]);
  const [answer, setAnswer] = useState<{ text: string; found: Found; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const text = query.trim();
  const { places, searching, hint } = usePlaces(text);

  useEffect(() => {
    if (!initial) inputRef.current?.focus();
    void loadIndex().then((index) => setRoutes(index.routes)).catch(() => {});
  }, []);
  useEffect(() => {
    lastTab = tab;
  }, [tab]);

  useEffect(() => {
    // La búsqueda va en la dirección: "atrás" regresa a estos mismos resultados.
    window.history.replaceState(
      window.history.state, '', hrefFor({ name: 'search', id: text || undefined }),
    );
    if (text.length < 2) return;
    const saved = answers.get(text);
    if (saved && Date.now() - saved.at < FRESH_MS)
      return setAnswer({ text, found: saved.found, error: '' });
    let alive = true;
    const timer = window.setTimeout(async () => {
      const asked = expand(text);
      try {
        const [people, posts, listings, groups] = await Promise.all([
          searchPeople(asked), searchPosts(asked), getListings({ search: text }), getGroups(text),
        ]);
        const found = { people, posts, listings, groups };
        answers.set(text, { at: Date.now(), found });
        if (alive) setAnswer({ text, found, error: '' });
      } catch (cause) {
        if (alive) setAnswer({ text, found: NOTHING, error: explain(cause) });
      }
    }, 300);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [text, attempt]);

  const matched = useMemo(() => (text ? findRoutes(routes, text) : []), [routes, text]);
  // Mientras llega la respuesta nueva se deja la anterior, sin parpadeos.
  const found = text.length < 2 ? NOTHING : answer?.found ?? NOTHING;
  const loading = text.length >= 2 && (answer?.text !== text || searching);
  const error = answer?.text === text ? answer.error : '';

  const remember = () => {
    if (text.length < 2) return;
    const next = [text, ...recent.filter((item) => item.toLowerCase() !== text.toLowerCase())];
    saveRecent(next.slice(0, MAX_RECENT));
    setRecent(next.slice(0, MAX_RECENT));
  };

  const rows: Record<Exclude<Tab, 'all'>, ReactNode[]> = {
    people: found.people.map((person) => (
      <Row
        key={person.id}
        href={hrefFor({ name: 'profile', id: person.handle })}
        icon={<Avatar account={person} size={44} />}
        title={<>{person.name} <Verified account={person} /></>}
        detail={[`@${person.handle}`, person.category, person.place].filter(Boolean).join(' · ')}
      />
    )),
    posts: found.posts.map((post) => (
      <Row
        key={post.id}
        href={hrefFor({ name: 'post', id: post.id })}
        icon={post.image ? <Thumb image={post.image} /> : <RowIcon><CommentIcon size={24} /></RowIcon>}
        title={post.caption || post.place || `Foto de ${post.author.name}`}
        detail={[`@${post.author.handle}`, post.caption ? post.place : null].filter(Boolean).join(' · ')}
      />
    )),
    places: places.map((place) => (
      <PlaceRow key={`${place.name}-${place.point.join()}`} place={place} onOpen={remember} />
    )),
    listings: found.listings.map((item) => (
      <Row
        key={item.id}
        href={hrefFor({ name: 'listing', id: item.id })}
        icon={<Thumb image={item.images[0]!} />}
        title={item.title}
        detail={`${formatPrice(item.price)} · ${item.place}`}
      />
    )),
    groups: found.groups.map((group) => (
      <Row
        key={group.id}
        href={hrefFor({ name: 'group', id: group.id })}
        icon={<RowIcon><GroupIcon size={24} /></RowIcon>}
        title={group.name}
        detail={group.place ?? group.about}
      />
    )),
    routes: matched.map((route) => (
      <Row
        key={route.id}
        href={hrefFor({ name: 'routes', id: route.id })}
        icon={
          <span className="route-badge" style={{ backgroundColor: routeColor(route) }}>
            {route.shortName}
          </span>
        }
        title={route.longName}
      />
    )),
  };
  const kinds = Object.keys(rows) as Exclude<Tab, 'all'>[];
  // "ruta 7" busca una ruta: que no quede hasta abajo.
  if (/\b(rutas?|cami[oó]n|micro|combi)\b/i.test(text) || /^\d{1,3}$/.test(text))
    kinds.sort((a, b) => Number(b === 'routes') - Number(a === 'routes'));
  const shown = tab === 'all' ? kinds : [tab];
  const isEmpty = shown.every((kind) => rows[kind].length === 0);

  return (
    <div className="search-view" onClickCapture={(event) => {
      if ((event.target as Element).closest('.row-list a')) remember();
    }}>
      <h1 className="sr-only">Buscar</h1>
      <form
        className="search-top"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          remember();
          inputRef.current?.blur();
        }}
      >
        <div className="search-shell">
          <SearchIcon size={20} />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Personas, publicaciones, lugares"
            aria-label="Buscar en Malla"
            autoComplete="off"
            enterKeyHint="search"
            maxLength={80}
          />
          {query ? (
            <button
              type="button"
              className="search-clear"
              aria-label="Limpiar búsqueda"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
            >
              <CloseIcon size={15} />
            </button>
          ) : null}
        </div>
        {text ? (
          <div className="chips" role="group" aria-label="Qué buscar">
            {(Object.keys(TABS) as Tab[]).map((id) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
                {TABS[id]}
              </button>
            ))}
          </div>
        ) : null}
      </form>

      <div className="view">
        {!text ? (
          recent.length ? (
            <section>
              <div className="search-title">
                <h2 className="list-title">Lo que buscaste</h2>
                <button
                  type="button"
                  onClick={() => {
                    saveRecent([]);
                    setRecent([]);
                  }}
                >
                  Borrar
                </button>
              </div>
              <ul className="row-list">
                {recent.map((item) => (
                  <li key={item}>
                    <button type="button" className="row-button" onClick={() => setQuery(item)}>
                      <SearchIcon size={20} />
                      <span className="row-text">{item}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="muted">
              Escribe un nombre, un negocio, una colonia o una ruta. No importa si no te acuerdas de
              cómo se escribe.
            </p>
          )
        ) : (
          <>
            {error ? <ErrorState message={error} onRetry={() => setAttempt(attempt + 1)} /> : null}
            {shown.map((kind) =>
              rows[kind].length ? (
                <section key={kind} className="section">
                  <div className="search-title">
                    <h2 className="list-title">{TABS[kind]}</h2>
                    {tab === 'all' && rows[kind].length > PREVIEW ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTab(kind);
                          window.scrollTo({ top: 0 });
                        }}
                      >
                        Ver más
                      </button>
                    ) : null}
                  </div>
                  <ul className="row-list">
                    {tab === 'all' ? rows[kind].slice(0, PREVIEW) : rows[kind]}
                  </ul>
                </section>
              ) : null,
            )}
            {isEmpty && loading ? (
              <LoadingBlock lines={3} />
            ) : isEmpty && !error ? (
              <div className="state-box" role="status">
                <h2>No encontré “{text}”</h2>
                <p>{hint ?? 'Prueba con menos palabras o con otra forma de decirlo.'}</p>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

const RowIcon = ({ children }: { children: ReactNode }) => <span className="row-icon">{children}</span>;
const Thumb = ({ image }: { image: string }) => (
  <img className="row-thumb" src={photoUrl(image)} crossOrigin="anonymous" alt="" loading="lazy" />
);

type RowProps = { href: string; icon: ReactNode; title: ReactNode; detail?: string };
function Row({ href, icon, title, detail }: RowProps) {
  return (
    <li>
      <a href={href}>
        {icon}
        <span className="row-text">
          <strong className="row-clip">{title}</strong>
          {detail ? <small>{detail}</small> : null}
        </span>
        <ChevronRightIcon size={18} />
      </a>
    </li>
  );
}

/** Un lugar ofrece dos cosas: qué ruta te lleva y verlo en Google Maps. */
function PlaceRow({ place, onOpen }: { place: Place; onOpen: () => void }) {
  const [open, setOpen] = useState(false);
  const [lat, lng] = place.point;
  return (
    <li>
      <button
        type="button"
        className="row-button"
        aria-expanded={open}
        onClick={() => {
          if (!open) onOpen();
          setOpen(!open);
        }}
      >
        <RowIcon><PinIcon size={24} /></RowIcon>
        <span className="row-text">
          <strong className="row-clip">{place.name}</strong>
          {place.detail ? <small>{place.detail}</small> : null}
        </span>
      </button>
      {open ? (
        <div className="row-actions">
          <a className="button button-primary" href={tripTo(place.name, place.point)}>
            Qué ruta me lleva
          </a>
          <a
            className="button button-outline"
            href={mapsUrl(place.name, { lat, lng })}
            target="_blank"
            rel="noreferrer"
          >
            Google Maps
          </a>
        </div>
      ) : null}
    </li>
  );
}
