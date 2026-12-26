import { useEffect, useMemo, useState } from 'react';
import type { RouteDetail, RouteIndexEntry } from '../types';
import { loadRoute } from '../lib/data';
import { formatDate, formatKm, KIND_LABEL } from '../lib/format';
import { routeColor } from '../lib/colors';
import { hrefFor } from '../lib/router';
import { useSaved } from '../lib/saved';
import { BookmarkIcon, FlagIcon, PinIcon } from '../components/Icons';
import { RouteMap } from '../components/RouteMap';
import { StreetMap } from '../components/StreetMap';
import {
  ErrorState,
  LoadingBlock,
  StatusLine,
} from '../components/ui';

type RouteDetailViewProps = {
  entry: RouteIndexEntry;
};

export function RouteDetailView({ entry }: RouteDetailViewProps) {
  const [route, setRoute] = useState<RouteDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { isSaved, toggle } = useSaved();

  useEffect(() => {
    let alive = true;
    setError(null);
    setRoute(null);
    loadRoute(entry)
      .then((detail) => {
        if (alive) setRoute(detail);
      })
      .catch((cause: unknown) => {
        if (alive) {
          setError(cause instanceof Error ? cause.message : 'No se pudo cargar la ruta.');
        }
      });
    return () => {
      alive = false;
    };
  }, [entry, attempt]);

  const mapPaths = useMemo(
    () =>
      route ? [{ id: route.id, points: route.path, color: routeColor(route), width: 6 }] : [],
    [route],
  );

  if (error) {
    return (
      <div className="view detail-view detail-state">
        <ErrorState message={error} onRetry={() => setAttempt((value) => value + 1)} />
      </div>
    );
  }

  if (!route) {
    return (
      <div className="view detail-view detail-state">
        <div className="skeleton-map" />
        <LoadingBlock lines={3} />
      </div>
    );
  }

  const color = routeColor(route);
  const saved = isSaved(route.id);
  const reportText = `Hola, quiero reportar un cambio en la ruta ${route.shortName} (${route.longName}) de Malla: `;
  const reportUrl = `https://wa.me/?text=${encodeURIComponent(reportText)}`;

  const facts = [
    { label: 'Operador', value: route.operator },
    { label: 'Frecuencia', value: route.frequency },
    { label: 'Horario', value: route.schedule },
  ].filter((fact): fact is { label: string; value: string } => Boolean(fact.value));

  return (
    <div className="view detail-view">
      <div className="detail-map">
        <StreetMap
          paths={mapPaths}
          view={route.path}
          inPage
          ariaLabel={`Mapa de la ruta ${route.shortName}`}
          sketch={
            <RouteMap
              route={route}
              color={color}
              ariaLabel={`Trazado de la ruta ${route.shortName}`}
            />
          }
        />
      </div>

      <div className="detail-body">
        <div className="detail-eyebrow">
          <span>Ruta {route.shortName}</span>
          <StatusLine status={route.verification.status} />
        </div>
        <h1>{route.longName}</h1>
        <p className="detail-meta">
          {formatKm(route.lengthMeters)} de recorrido
        </p>

        <div className="detail-actions">
          <a className="button button-primary" href={hrefFor({ name: 'dropoff', id: route.id })}>
            <PinIcon size={18} />
            ¿Dónde me bajo?
          </a>
          <button
            type="button"
            className={`save-square ${saved ? 'is-saved' : ''}`}
            onClick={() => toggle(route.id)}
            aria-label={saved ? 'Quitar de guardadas' : 'Guardar ruta'}
            aria-pressed={saved}
          >
            <BookmarkIcon size={20} filled={saved} />
          </button>
        </div>

        <p className="detail-map-note">Recorrido aproximado, sin verificar en campo.</p>

        <section className="detail-section">
          <h2>Cómo se usa</h2>
          <p>
            {route.boardingNotes ??
              'Aquí no hay paradas: te subes y te bajas donde quieras. Hazle la señal en cualquier punto del recorrido y pide la bajada unos metros antes.'}
          </p>
        </section>

        {route.stops.length > 0 ? (
          <section className="detail-section">
            <h2>Lugares conocidos en el camino</h2>
            <ol className="stop-list">
              {route.stops.map((stop, index) => (
                <li key={`${stop.name}-${index}`}>
                  <span className="stop-index">{index + 1}</span>
                  <span>
                    <strong>{stop.name}</strong>
                    {stop.kind ? <small>{KIND_LABEL[stop.kind]}</small> : null}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section className="detail-section">
          <h2>Datos</h2>
          {facts.length > 0 ? (
            <dl className="facts">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="muted">
              Frecuencia, horario y operador están por confirmar con choferes y usuarios.
            </p>
          )}
          <p className="small-muted">
            La tarifa cambia según la ruta y la zona; por eso no mostramos un precio que puede
            no cumplirse. Pregúntale al chofer antes de subir.
          </p>
        </section>

        <section className="detail-section">
          <h2>Fuente</h2>
          <p className="source-line">
            <a href={route.source.url} target="_blank" rel="noreferrer">
              {route.source.name}
            </a>
            {' · '}
            extraída el {formatDate(route.source.retrievedAt)}
          </p>
          <p className="small-muted">Última actualización: {formatDate(route.updatedAt)}.</p>
          <p className="disclaimer">
            Malla no es una app oficial del transporte ni de ningún ayuntamiento. Los datos
            pueden cambiar; confirma con el chofer antes de viajar.
          </p>
        </section>

        <a className="report-link" href={reportUrl} target="_blank" rel="noreferrer">
          <FlagIcon size={18} />
          Reportar un cambio
        </a>
      </div>
    </div>
  );
}
