import { useEffect, useMemo, useState } from 'react';
import type { LatLng, RouteIndex } from '../types';
import { loadPaths } from '../lib/data';
import { formatMeters } from '../lib/format';
import { routeColor } from '../lib/colors';
import { createProjection, haversine, pathBearing } from '../lib/geo';
import { hrefFor } from '../lib/router';
import { findDirectTrips, MAX_WALK_METERS } from '../lib/trip';
import type { RoutePath } from '../lib/trip';
import { useLocate } from '../lib/useLocate';
import { streetText, useStreet } from '../lib/useStreet';
import { ChevronRightIcon, LocateIcon, PinIcon } from '../components/Icons';
import { PathCanvas } from '../components/PathCanvas';
import type { MapMarker } from '../components/PathCanvas';
import { StreetMap } from '../components/StreetMap';
import type { StreetMarker } from '../components/StreetMap';
import { ErrorState, InfoNote } from '../components/ui';

type End = 'from' | 'to';

/** Más lejos que esto del centro, el punto ya no es de la zona. */
const ZONE_METERS = 45_000;
const FIRST_RESULTS = 6;
/** Mancha urbana de Tampico y Madero: a este acercamiento ya se leen las avenidas. */
const CITY_VIEW: LatLng[] = [
  [22.205, -97.9],
  [22.295, -97.8],
];

export function TripView({ index }: { index: RouteIndex }) {
  const [routes, setRoutes] = useState<RoutePath[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [from, setFrom] = useState<LatLng | null>(null);
  const [to, setTo] = useState<LatLng | null>(null);
  const [picking, setPicking] = useState<End>('from');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [zoneMessage, setZoneMessage] = useState<string | null>(null);

  const place = (point: LatLng, end: End) => {
    if (haversine(point, index.zone.center) > ZONE_METERS) {
      setZoneMessage('Ese punto queda fuera de Tampico, Madero y Altamira.');
      return;
    }
    setZoneMessage(null);
    setSelectedId(null);
    setShowAll(false);
    if (end === 'from') {
      setFrom(point);
      setPicking('to');
    } else {
      setTo(point);
    }
  };
  const { locate, locating, message, clearMessage } = useLocate((point) => place(point, 'from'));

  useEffect(() => {
    let alive = true;
    setError(null);
    loadPaths()
      .then((loaded) => {
        if (alive) setRoutes(loaded);
      })
      .catch((cause: unknown) => {
        if (alive) setError(cause instanceof Error ? cause.message : 'No se cargaron las rutas.');
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  const byId = useMemo(() => new Map(index.routes.map((route) => [route.id, route])), [index]);
  const pathById = useMemo(
    () => new Map((routes ?? []).map((route) => [route.id, route.path])),
    [routes],
  );
  const trips = useMemo(
    () => (from && to && routes ? findDirectTrips(from, to, routes) : null),
    [from, to, routes],
  );
  const selected = trips?.find((trip) => trip.id === selectedId) ?? trips?.[0] ?? null;
  const selectedRoute = selected ? byId.get(selected.id) : undefined;
  const selectedPath = selected ? pathById.get(selected.id) : undefined;

  const fromStreet = useStreet(from, null);
  const toStreet = useStreet(to, null);
  const boardStreet = useStreet(
    selected?.board.point ?? null,
    selected && selectedPath ? pathBearing(selectedPath, selected.board.segmentIndex) : null,
  );
  const exitStreet = useStreet(
    selected?.exit.point ?? null,
    selected && selectedPath ? pathBearing(selectedPath, selected.exit.segmentIndex) : null,
  );

  const paths = useMemo(
    () =>
      selectedRoute && selectedPath
        ? [
            {
              id: selectedRoute.id,
              points: selectedPath,
              color: routeColor(selectedRoute),
              width: 7,
            },
          ]
        : [],
    [selectedRoute, selectedPath],
  );
  const markers = useMemo(() => {
    const list: StreetMarker[] = [];
    if (from) list.push({ kind: 'from', point: from, label: 'Sales' });
    if (to) list.push({ kind: 'to', point: to, label: 'Llegas' });
    if (selected) {
      list.push({ kind: 'ride', point: selected.board.point, label: 'Súbete' });
      list.push({ kind: 'ride', point: selected.exit.point, label: 'Bájate' });
    }
    return list;
  }, [from, to, selected]);
  const sketchMarkers = useMemo(() => {
    const list: MapMarker[] = [];
    if (from) list.push({ point: from, color: '#1b1b1f', kind: 'user', label: 'Sales' });
    if (to) list.push({ point: to, color: '#cf4425', kind: 'destination', label: 'Llegas' });
    return list;
  }, [from, to]);
  const focus = useMemo(() => (from && to ? [from, to] : null), [from, to]);

  const sketchPaths = useMemo(
    () =>
      (routes ?? [])
        .filter((route) => byId.get(route.id)?.featured)
        .map((route) => ({ id: route.id, points: route.path, color: '#9a9aa3', width: 4 })),
    [routes, byId],
  );
  const projection = useMemo(() => {
    const points = sketchPaths.flatMap((path) => path.points);
    return createProjection(points.length ? points : CITY_VIEW, 1000, 1000, 64);
  }, [sketchPaths]);

  const near = from && to ? haversine(from, to) < 400 : false;
  const shown = trips ? (showAll ? trips : trips.slice(0, FIRST_RESULTS)) : [];
  const pick = (point: LatLng) => {
    clearMessage();
    place(point, picking);
  };

  const endButton = (end: End, value: LatLng | null, label: string, name: string | null) => (
    <button
      type="button"
      className={`trip-end ${picking === end ? 'is-active' : ''}`}
      aria-pressed={picking === end}
      onClick={() => setPicking(end)}
    >
      <span className={`trip-dot trip-dot--${end}`} aria-hidden="true" />
      <span className="trip-end-copy">
        <small>{label}</small>
        <strong>{value ? (name ?? 'Punto en el mapa') : 'Toca el mapa'}</strong>
      </span>
    </button>
  );

  return (
    <div className="view trip-view">
      <h1 className="sr-only">¿Cómo llego?</h1>

      <div className="trip-ends">
        {endButton('from', from, 'Sales de', fromStreet ? streetText(fromStreet) : null)}
        {endButton('to', to, 'Vas a', toStreet ? streetText(toStreet) : null)}
      </div>

      <div className="big-map">
        <StreetMap
          paths={paths}
          markers={markers}
          view={CITY_VIEW}
          focus={focus}
          onPick={pick}
          ariaLabel="Mapa de la zona. Toca de dónde sales y a dónde vas."
          sketch={
            <PathCanvas
              projection={projection}
              paths={[
                ...sketchPaths,
                ...paths.map((path) => ({ ...path, width: 14 })),
              ]}
              markers={sketchMarkers}
              onPick={pick}
              ariaLabel="Esquema de la zona. Toca de dónde sales y a dónde vas."
            />
          }
        />
        {from && to ? null : (
          <span className="map-hint">
            <PinIcon size={15} />
            {picking === 'from' ? 'Toca de dónde sales' : 'Toca a dónde vas'}
          </span>
        )}
        <button
          type="button"
          className="map-locate"
          onClick={locate}
          disabled={locating}
          aria-label={locating ? 'Buscando tu ubicación' : 'Salir desde mi ubicación'}
          title="Salir desde mi ubicación"
        >
          <LocateIcon size={20} />
        </button>
      </div>

      <div className="map-panel" aria-live="polite">
        {message ? <p className="small-muted">{message}</p> : null}
        {zoneMessage ? <InfoNote tone="warning">{zoneMessage}</InfoNote> : null}
        {error ? (
          <ErrorState message={error} onRetry={() => setAttempt((value) => value + 1)} />
        ) : !trips ? (
          <p className="dropoff-help">
            Marca los dos puntos y te decimos qué ruta tomar, en qué calle subirte y en cuál
            bajarte.
          </p>
        ) : trips.length === 0 ? (
          <div className="state-box">
            <h2>Ninguna ruta directa</h2>
            <p>
              Ninguna pasa a menos de {MAX_WALK_METERS} m de los dos puntos. Mueve uno hacia una
              avenida; Malla todavía no calcula transbordos.
            </p>
          </div>
        ) : (
          <>
            {near ? (
              <InfoNote>Los dos puntos están muy cerca: quizá te conviene caminar.</InfoNote>
            ) : null}
            <p className="trip-count">
              {trips.length === 1 ? '1 ruta te sirve' : `${trips.length} rutas te sirven`}
            </p>
            <ul className="trip-list">
              {shown.map((trip) => {
                const route = byId.get(trip.id);
                if (!route) return null;
                const active = selected?.id === trip.id;
                return (
                  <li key={trip.id} className={`trip-card ${active ? 'is-active' : ''}`}>
                    <button
                      type="button"
                      className="trip-card-main"
                      aria-pressed={active}
                      onClick={() => setSelectedId(trip.id)}
                    >
                      <span className="trip-badge" style={{ backgroundColor: routeColor(route) }}>
                        {route.shortName}
                      </span>
                      <span className="trip-card-copy">
                        <strong>{route.longName}</strong>
                        <small>Caminas unos {formatMeters(trip.walkMeters)} en total</small>
                      </span>
                    </button>
                    {active ? (
                      <div className="trip-steps">
                        <p>
                          <b>Súbete</b>{' '}
                          {boardStreet ? `en ${streetText(boardStreet)}` : 'en el punto marcado'}
                          <small> · a {formatMeters(trip.board.distanceMeters)}</small>
                        </p>
                        <p>
                          <b>Bájate</b>{' '}
                          {exitStreet ? `en ${streetText(exitStreet)}` : 'en el punto marcado'}
                          <small> · a {formatMeters(trip.exit.distanceMeters)}</small>
                        </p>
                        <a href={hrefFor({ name: 'detail', id: trip.id })}>
                          Ver la ruta <ChevronRightIcon size={15} />
                        </a>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {!showAll && trips.length > FIRST_RESULTS ? (
              <button type="button" className="load-more" onClick={() => setShowAll(true)}>
                Ver más <span>{trips.length - FIRST_RESULTS}</span>
              </button>
            ) : null}
            <InfoNote tone="warning">
              Todavía no confirmamos hacia dónde va cada ruta. Antes de subirte, pregúntale al
              chofer si va para tu destino.
            </InfoNote>
          </>
        )}
        <p className="footnote">
          Distancias en línea recta. Nombres de calles de OpenStreetMap. Tu ubicación y tus
          puntos no se guardan.
        </p>
      </div>
    </div>
  );
}
