import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LatLng, RouteIndex, RouteIndexEntry } from '../types';
import { readTrip } from '../lib/router';
import { loadPaths } from '../lib/data';
import { formatMeters } from '../lib/format';
import { routeColor } from '../lib/colors';
import { createProjection, haversine, pathBearing } from '../lib/geo';
import { useSaved } from '../lib/saved';
import { findDirectTrips, MAX_WALK_METERS } from '../lib/trip';
import type { RoutePath } from '../lib/trip';
import { useLocate } from '../lib/useLocate';
import { useOverlay } from '../lib/useOverlay';
import { streetText, useStreet } from '../lib/useStreet';
import { CloseIcon, LocateIcon, PushpinIcon, SwapIcon } from '../components/Icons';
import { PathCanvas } from '../components/PathCanvas';
import type { MapMarker } from '../components/PathCanvas';
import { PlaceSearch } from '../components/PlaceSearch';
import { RoutesDrawer } from '../components/RoutesDrawer';
import { StreetMap } from '../components/StreetMap';
import type { StreetMarker } from '../components/StreetMap';
import { ErrorState } from '../components/ui';

type End = 'from' | 'to';
/** Sin nombre es un punto tocado en el mapa: se muestra la calle. */
type Spot = { point: LatLng; name: string | null; isMe?: boolean };

/** Más lejos que esto del centro, el punto ya no es de la zona. */
const ZONE_METERS = 45_000;
const MAX_RESULTS = 5;
/** Mancha urbana de Tampico y Madero: a este acercamiento ya se leen las avenidas. */
const CITY_VIEW: LatLng[] = [
  [22.205, -97.9],
  [22.295, -97.8],
];
const PROMPT: Record<End, string> = { from: '¿De dónde sales?', to: '¿A dónde vas?' };

/** Lo que publicó la prensa sobre un cambio de esta ruta, con su enlace. */
function Notice({ route }: { route: RouteIndexEntry }) {
  if (!route.notice) return null;
  return (
    <p className="route-notice">
      {route.notice.text}{' '}
      <a href={route.notice.url} target="_blank" rel="noopener noreferrer">
        Ver la nota
      </a>
    </p>
  );
}

type TransitViewProps = {
  index: RouteIndex;
  routeId: string | null;
  routesOpen: boolean;
  onCloseRoutes: () => void;
};

/** Rutas Públicas: el mapa, de dónde sales, a dónde vas y la ruta que te sirve. */
export function TransitView({ index, routeId, routesOpen, onCloseRoutes }: TransitViewProps) {
  const [routes, setRoutes] = useState<RoutePath[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [from, setFrom] = useState<Spot | null>(null);
  const [to, setTo] = useState<Spot | null>(() => readTrip(routeId));
  const [pickedId, setPickedId] = useState<string | null>(to ? null : routeId);
  const [tripId, setTripId] = useState<string | null>(null);
  const [searching, setSearching] = useState<End>('to');
  const [onMap, setOnMap] = useState<End | null>(null);
  const [zoneMessage, setZoneMessage] = useState<string | null>(null);
  const search = useOverlay();
  const untouched = useRef(true);
  const { isSaved, toggle } = useSaved();

  const place = useCallback(
    (spot: Spot, end: End) => {
      setOnMap(null);
      if (haversine(spot.point, index.zone.center) > ZONE_METERS) {
        setZoneMessage(
          spot.isMe
            ? 'Estás fuera de la zona. Escribe de dónde sales.'
            : 'Ese punto queda fuera de Tampico, Madero y Altamira.',
        );
        return;
      }
      untouched.current = false;
      setZoneMessage(null);
      setTripId(null);
      setPickedId(null);
      (end === 'from' ? setFrom : setTo)(spot);
    },
    [index.zone.center],
  );

  const { locate, locating, message, clearMessage } = useLocate();
  const locateFor = (end: End) =>
    locate((point) => place({ point, name: 'Mi ubicación', isMe: true }, end));

  // Al entrar se busca tu ubicación, para abrir el mapa donde estás. Si llegaste por una
  // ruta en particular, se muestra esa ruta y no se pide nada.
  useEffect(() => {
    if (pickedId) return;
    locate((point) => {
      // Si mientras tanto ya elegiste algo, tu elección manda.
      if (!untouched.current) return;
      place({ point, name: 'Mi ubicación', isMe: true }, 'from');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    () => (from && to && routes ? findDirectTrips(from.point, to.point, routes) : null),
    [from, to, routes],
  );
  const picked = pickedId ? byId.get(pickedId) ?? null : null;
  const trip = picked ? null : trips?.find((item) => item.id === tripId) ?? trips?.[0] ?? null;
  const drawn = picked ?? (trip ? byId.get(trip.id) ?? null : null);
  const drawnPath = drawn ? pathById.get(drawn.id) ?? null : null;
  const hasPath = Boolean(drawnPath && drawnPath.length > 1);

  const boardStreet = useStreet(
    trip?.board.point ?? null,
    trip && drawnPath ? pathBearing(drawnPath, trip.board.segmentIndex) : null,
  );
  const exitStreet = useStreet(
    trip?.exit.point ?? null,
    trip && drawnPath ? pathBearing(drawnPath, trip.exit.segmentIndex) : null,
  );
  const fromStreet = useStreet(from && !from.name ? from.point : null, null);
  const toStreet = useStreet(to && !to.name ? to.point : null, null);

  const paths = useMemo(
    () =>
      drawn && drawnPath && drawnPath.length > 1
        ? [{ id: drawn.id, points: drawnPath, color: routeColor(drawn), width: 7 }]
        : [],
    [drawn, drawnPath],
  );
  const markers = useMemo(() => {
    const list: StreetMarker[] = [];
    if (from) {
      list.push(
        from.isMe
          ? { kind: 'user', point: from.point }
          : { kind: 'from', point: from.point, label: 'Sales' },
      );
    }
    if (to) list.push({ kind: 'to', point: to.point, label: 'Llegas' });
    if (trip) {
      list.push({ kind: 'ride', point: trip.board.point, label: 'Súbete' });
      list.push({ kind: 'ride', point: trip.exit.point, label: 'Bájate' });
    }
    return list;
  }, [from, to, trip]);
  const focus = useMemo(() => {
    if (picked) return drawnPath && drawnPath.length > 1 ? drawnPath : null;
    const ends = [from, to].flatMap((spot) => (spot ? [spot.point] : []));
    return ends.length > 0 ? ends : null;
  }, [picked, drawnPath, from, to]);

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
  const sketchMarkers = useMemo(() => {
    const list: MapMarker[] = [];
    if (from) list.push({ point: from.point, color: '#1b1b1f', kind: 'user', label: 'Sales' });
    if (to) list.push({ point: to.point, color: '#cf4425', kind: 'destination', label: 'Llegas' });
    return list;
  }, [from, to]);

  const pickOnMap = (point: LatLng) => {
    // Tocar el mapa llena lo que falte. Con todo listo solo cambia algo si lo pediste.
    const end = onMap ?? (picked ? null : !from ? 'from' : !to ? 'to' : null);
    if (!end) return;
    clearMessage();
    place({ point, name: null }, end);
  };

  const openSearch = (end: End) => {
    setSearching(end);
    setOnMap(null);
    search.show();
  };

  const field = (end: End) => {
    const spot = end === 'from' ? from : to;
    const street = end === 'from' ? fromStreet : toStreet;
    const text = spot
      ? spot.name ?? (street ? streetText(street) : 'Punto en el mapa')
      : end === 'from' && locating
        ? 'Buscando tu ubicación…'
        : PROMPT[end];
    return (
      <button
        type="button"
        className={`transit-field ${spot ? '' : 'is-empty'}`}
        aria-label={`${PROMPT[end]} ${spot ? text : ''}`.trim()}
        onClick={() => openSearch(end)}
      >
        <span className={`trip-dot trip-dot--${end}`} aria-hidden="true" />
        <span>{text}</span>
      </button>
    );
  };

  const note = zoneMessage ?? message;

  return (
    <div className="transit">
      <h1 className="sr-only">Rutas Públicas</h1>
      <div className="transit-map">
        <StreetMap
          paths={paths}
          markers={markers}
          view={CITY_VIEW}
          focus={focus}
          onPick={pickOnMap}
          ariaLabel="Mapa de la zona"
          sketch={
            <PathCanvas
              projection={projection}
              paths={[...sketchPaths, ...paths.map((path) => ({ ...path, width: 14 }))]}
              markers={sketchMarkers}
              onPick={pickOnMap}
              ariaLabel="Esquema de la zona"
            />
          }
        />
        {onMap ? (
          <span className="map-hint" role="status">
            {onMap === 'from' ? 'Toca de dónde sales' : 'Toca a dónde vas'}
          </span>
        ) : null}
        <button
          type="button"
          className="map-locate"
          onClick={() => locateFor('from')}
          disabled={locating}
          title="Mi ubicación"
          aria-label={locating ? 'Buscando tu ubicación' : 'Ir a mi ubicación'}
        >
          <LocateIcon size={24} />
        </button>
      </div>

      <div className="transit-sheet">
        {picked ? (
          <div className="transit-picked">
            <span className="route-badge" style={{ backgroundColor: routeColor(picked) }}>
              {picked.shortName}
            </span>
            <strong>{picked.longName}</strong>
            <button
              type="button"
              className={isSaved(picked.id) ? 'is-pinned' : ''}
              aria-pressed={isSaved(picked.id)}
              aria-label={isSaved(picked.id) ? 'Quitar el pin' : 'Fijar esta ruta arriba'}
              onClick={() => toggle(picked.id)}
            >
              <PushpinIcon size={22} filled={isSaved(picked.id)} />
            </button>
            <button type="button" aria-label="Quitar la ruta del mapa" onClick={() => setPickedId(null)}>
              <CloseIcon size={22} />
            </button>
            {routes && !hasPath ? <p>La fuente no trae el recorrido de esta ruta.</p> : null}
            <Notice route={picked} />
          </div>
        ) : null}

        <div className="transit-fields">
          {field('from')}
          {field('to')}
          {from || to ? (
            <button
              type="button"
              className="transit-swap"
              aria-label="Intercambiar salida y destino"
              onClick={() => {
                setFrom(to);
                setTo(from);
                setTripId(null);
              }}
            >
              <SwapIcon size={22} />
            </button>
          ) : null}
        </div>
        {note ? (
          <p className="transit-note" role="status">
            {note}
          </p>
        ) : null}

        {error ? (
          <ErrorState message={error} onRetry={() => setAttempt((value) => value + 1)} />
        ) : trips && !picked ? (
          trips.length === 0 ? (
            <p className="transit-note">
              Ninguna ruta directa pasa a menos de {MAX_WALK_METERS} m de los dos puntos. Prueba
              con un punto sobre una avenida.
            </p>
          ) : (
            <>
              <ul className="transit-trips" aria-label="Rutas que te sirven">
                {trips.slice(0, MAX_RESULTS).map((item) => {
                  const route = byId.get(item.id) as RouteIndexEntry;
                  const active = item.id === trip?.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={active ? 'is-active' : ''}
                        aria-pressed={active}
                        onClick={() => setTripId(item.id)}
                      >
                        <span className="route-badge" style={{ backgroundColor: routeColor(route) }}>
                          {route.shortName}
                        </span>
                        <span>
                          <strong>{route.longName}</strong>
                          {active ? (
                            <small>
                              Súbete {boardStreet ? `en ${boardStreet.name}` : 'en el punto marcado'}
                              {' y bájate '}
                              {exitStreet ? `en ${exitStreet.name}` : 'en el otro punto'}.
                            </small>
                          ) : null}
                          <small>Caminas unos {formatMeters(item.walkMeters)}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {drawn ? <Notice route={drawn} /> : null}
              <p className="transit-note">
                Pregúntale al chofer si va hacia tu destino: el sentido aún no está confirmado.
              </p>
            </>
          )
        ) : null}
      </div>

      {search.open ? (
        <PlaceSearch
          title={PROMPT[searching]}
          onClose={search.hide}
          onPick={(found) => {
            clearMessage();
            place({ point: found.point, name: found.name }, searching);
            search.hide();
          }}
          onLocate={() => {
            locateFor(searching);
            search.hide();
          }}
          onUseMap={() => {
            setOnMap(searching);
            search.hide();
          }}
        />
      ) : null}
      {routesOpen ? (
        <RoutesDrawer
          routes={index.routes}
          activeId={drawn?.id ?? null}
          onClose={onCloseRoutes}
          onPick={(id) => {
            untouched.current = false;
            setPickedId(id);
            setOnMap(null);
            onCloseRoutes();
          }}
        />
      ) : null}
    </div>
  );
}
