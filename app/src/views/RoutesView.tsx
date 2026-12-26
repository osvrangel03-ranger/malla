import { useEffect, useMemo, useState } from 'react';
import type { RouteIndex, RouteIndexEntry } from '../types';
import { formatDate, formatKm, formatNumber, normalizeText } from '../lib/format';
import { routeColor } from '../lib/colors';
import { hrefFor } from '../lib/router';
import { ChevronRightIcon, CloseIcon, PinIcon, SearchIcon } from '../components/Icons';
import { RouteCard } from '../components/RouteCard';
import { RouteGlyph } from '../components/RouteGlyph';
import { EmptyState, SectionHeader } from '../components/ui';

type RoutesViewProps = {
  index: RouteIndex;
};

function FeaturedCard({ route }: { route: RouteIndexEntry }) {
  const color = routeColor(route);
  return (
    <a className="featured-card" href={hrefFor({ name: 'detail', id: route.id })}>
      <span className="featured-art">
        {route.preview && route.preview.length > 1 ? (
          <RouteGlyph points={route.preview} color={color} />
        ) : (
          <span className="featured-fallback">{route.shortName}</span>
        )}
      </span>
      <span className="featured-caption">
        <span className="featured-line">
          <strong>Ruta {route.shortName}</strong>
          <span>{formatKm(route.lengthMeters)}</span>
        </span>
        <span className="featured-name">{route.longName}</span>
      </span>
    </a>
  );
}

export function RoutesView({ index }: RoutesViewProps) {
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(24);

  const featured = index.routes.filter((route) => route.featured);
  const normalizedQuery = normalizeText(query);

  const filtered = useMemo(() => {
    if (!normalizedQuery) return index.routes;
    return index.routes.filter((route) =>
      normalizeText(`${route.shortName} ${route.longName} ${route.id} ${route.sourceSlug}`).includes(
        normalizedQuery,
      ),
    );
  }, [index.routes, normalizedQuery]);

  useEffect(() => {
    setVisibleCount(24);
  }, [normalizedQuery]);

  const visible = filtered.slice(0, visibleCount);

  return (
    <div className="view routes-view">
      <header className="page-head">
        <h1>Rutas</h1>
        <p>
          {formatNumber(index.routes.length)} rutas · Tampico, Ciudad Madero y Altamira
        </p>
      </header>

      <a className="trip-cta" href={hrefFor({ name: 'trip' })}>
        <PinIcon size={22} />
        <span>
          <strong>¿Cómo llego?</strong>
          <small>Marca de dónde sales y a dónde vas</small>
        </span>
        <ChevronRightIcon size={18} />
      </a>

      <label className="search-shell">
        <SearchIcon size={19} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Número, colonia o destino"
          aria-label="Buscar ruta"
          autoComplete="off"
        />
        {query ? (
          <button
            type="button"
            className="search-clear"
            onClick={() => setQuery('')}
            aria-label="Limpiar búsqueda"
          >
            <CloseIcon size={15} />
          </button>
        ) : null}
      </label>

      {featured.length > 0 && !query ? (
        <section className="section featured-section">
          <SectionHeader title="Destacadas" />
          <div className="featured-rail">
            {featured.map((route) => (
              <FeaturedCard key={route.id} route={route} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="section">
        <SectionHeader title={query ? 'Resultados' : 'Todas'} />

        {filtered.length === 0 ? (
          <EmptyState
            title="Nada con ese nombre"
            text="Prueba con el número de ruta o con un destino como Playa, Aeropuerto o Central de Abastos."
            action={
              <button type="button" className="button button-primary" onClick={() => setQuery('')}>
                Limpiar búsqueda
              </button>
            }
          />
        ) : (
          <div className="route-list">
            {visible.map((route) => (
              <RouteCard key={route.id} route={route} />
            ))}
          </div>
        )}

        {visibleCount < filtered.length ? (
          <button
            type="button"
            className="load-more"
            onClick={() => setVisibleCount((count) => count + 30)}
          >
            Ver más
            <span>{filtered.length - visibleCount}</span>
            <ChevronRightIcon size={16} />
          </button>
        ) : null}
      </section>

      <p className="footnote">
        Datos extraídos de Rutadirecta el {formatDate(index.updatedAt)}. Ninguna ruta está
        verificada en campo todavía.
      </p>
    </div>
  );
}
