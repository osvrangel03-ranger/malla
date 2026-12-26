import { useEffect, useMemo, useState } from 'react';
import type { RouteDetail, RouteIndex } from '../types';
import { loadRoute } from '../lib/data';
import { createProjection } from '../lib/geo';
import { routeColor } from '../lib/colors';
import { formatKm } from '../lib/format';
import { hrefFor } from '../lib/router';
import { ChevronRightIcon, CloseIcon } from '../components/Icons';
import { PathCanvas } from '../components/PathCanvas';
import { StreetMap } from '../components/StreetMap';
import { ErrorState, LoadingBlock, SectionHeader } from '../components/ui';

type MapViewProps = {
  index: RouteIndex;
};

const CITY_LABELS = [
  { point: [22.295, -97.936] as [number, number], text: 'Tampico' },
  { point: [22.215, -97.8] as [number, number], text: 'Madero' },
  { point: [22.405, -97.968] as [number, number], text: 'Altamira' },
];

export function MapView({ index }: MapViewProps) {
  const [routes, setRoutes] = useState<RouteDetail[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const featured = useMemo(() => index.routes.filter((route) => route.featured), [index.routes]);

  useEffect(() => {
    let alive = true;
    setError(null);
    setRoutes([]);
    Promise.all(featured.map((entry) => loadRoute(entry)))
      .then((details) => {
        if (alive) setRoutes(details);
      })
      .catch((cause: unknown) => {
        if (alive) {
          setError(cause instanceof Error ? cause.message : 'No se pudo cargar el mapa.');
        }
      });
    return () => {
      alive = false;
    };
  }, [featured, attempt]);

  const allPoints = useMemo(() => routes.flatMap((route) => route.path), [routes]);
  const projection = useMemo(
    () => (allPoints.length ? createProjection(allPoints, 1000, 1000, 64) : null),
    [allPoints],
  );
  const highlightedRoute = routes.find((route) => route.id === highlightId) ?? null;
  const mapPaths = useMemo(() => {
    const ordered = highlightId
      ? [
          ...routes.filter((route) => route.id !== highlightId),
          ...routes.filter((route) => route.id === highlightId),
        ]
      : routes;
    return ordered.map((route) => ({
      id: route.id,
      points: route.path,
      color: routeColor(route),
      width: highlightId === route.id ? 8 : 4,
      dimmed: Boolean(highlightId && highlightId !== route.id),
    }));
  }, [routes, highlightId]);
  const toggle = (id: string) => setHighlightId((current) => (current === id ? null : id));

  return (
    <div className="view map-view">
      <header className="page-head page-head-tight">
        <h1>Mapa</h1>
        <p>{featured.length} rutas destacadas. Toca una línea.</p>
      </header>

      {error ? (
        <ErrorState message={error} onRetry={() => setAttempt((value) => value + 1)} />
      ) : routes.length === 0 ? (
        <div className="map-loading">
          <div className="skeleton-map" />
          <LoadingBlock lines={1} />
        </div>
      ) : projection ? (
        <>
          <div className="zone-map-wrap">
            <StreetMap
              paths={mapPaths}
              view={allPoints}
              onPathClick={toggle}
              ariaLabel="Mapa de las rutas destacadas. Toca una línea para resaltarla."
              sketch={
                <PathCanvas
                  projection={projection}
                  paths={mapPaths}
                  labels={CITY_LABELS}
                  onPathClick={toggle}
                  ariaLabel="Esquema de las rutas destacadas de la zona"
                />
              }
            />
          </div>

          <section className="section map-legend-section">
            <SectionHeader title="En este mapa" />
            <div className="legend-list">
              {routes.map((route) => {
                const active = route.id === highlightId;
                const color = routeColor(route);
                return (
                  <div key={route.id} className={`legend-row ${active ? 'is-active' : ''}`}>
                    <button
                      type="button"
                      className="legend-main"
                      onClick={() =>
                        setHighlightId((current) => (current === route.id ? null : route.id))
                      }
                      aria-pressed={active}
                    >
                      <span className="legend-dot" style={{ backgroundColor: color }} />
                      <span className="legend-number">{route.shortName}</span>
                      <span className="legend-copy">
                        <span className="legend-name">{route.longName}</span>
                        <span className="legend-meta">{formatKm(route.lengthMeters)}</span>
                      </span>
                    </button>
                    <a
                      className="legend-open"
                      href={hrefFor({ name: 'detail', id: route.id })}
                      aria-label={`Ver ruta ${route.shortName}`}
                    >
                      <ChevronRightIcon size={18} />
                    </a>
                  </div>
                );
              })}
            </div>
          </section>

          <p className="footnote">
            Las líneas muestran por dónde pasa cada ruta. Te subes y te bajas donde quieras; el
            recorrido todavía no está verificado.
          </p>

          {highlightedRoute ? (
            <div className="map-selection" role="status">
              <span
                className="legend-dot"
                style={{ backgroundColor: routeColor(highlightedRoute) }}
              />
              <a className="map-selection-copy" href={hrefFor({ name: 'detail', id: highlightedRoute.id })}>
                <strong>Ruta {highlightedRoute.shortName}</strong>
                <span>{highlightedRoute.longName}</span>
              </a>
              <a
                className="map-selection-open"
                href={hrefFor({ name: 'detail', id: highlightedRoute.id })}
              >
                Ver
              </a>
              <button
                type="button"
                className="map-selection-close"
                onClick={() => setHighlightId(null)}
                aria-label="Quitar resaltado"
              >
                <CloseIcon size={16} />
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
