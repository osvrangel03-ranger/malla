import { useEffect, useMemo, useRef, useState } from 'react';
import type { LatLng, RouteDetail, RouteIndexEntry } from '../types';
import { loadRoute } from '../lib/data';
import { formatMeters } from '../lib/format';
import { routeColor } from '../lib/colors';
import { nearestPointOnPath, nearestStop, pathBearing } from '../lib/geo';
import { streetText, useStreet } from '../lib/useStreet';
import { useLocate } from '../lib/useLocate';
import { LocateIcon, PinIcon } from '../components/Icons';
import { RouteMap } from '../components/RouteMap';
import { StreetMap } from '../components/StreetMap';
import type { StreetMarker } from '../components/StreetMap';
import { ErrorState, InfoNote, LoadingBlock } from '../components/ui';

type DropoffViewProps = {
  entry: RouteIndexEntry;
};

/** Una referencia solo ayuda si está a la vista del punto donde te bajas. */
const REFERENCE_METERS = 300;

export function DropoffView({ entry }: DropoffViewProps) {
  const [route, setRoute] = useState<RouteDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [destination, setDestination] = useState<LatLng | null>(null);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const { locate, locating, message, clearMessage } = useLocate(setUserLocation);
  const resultRef = useRef<HTMLElement | null>(null);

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

  const nearest = useMemo(
    () => (route && destination ? nearestPointOnPath(destination, route.path) : null),
    [route, destination],
  );
  const street = useStreet(
    nearest?.point ?? null,
    route && nearest ? pathBearing(route.path, nearest.segmentIndex) : null,
  );
  const reference = useMemo(() => {
    if (!route || !nearest) return null;
    const found = nearestStop(route.stops, nearest.point);
    return found && found.distanceMeters <= REFERENCE_METERS ? found : null;
  }, [route, nearest]);
  const userNearest = useMemo(
    () => (route && userLocation ? nearestPointOnPath(userLocation, route.path) : null),
    [route, userLocation],
  );

  const paths = useMemo(
    () =>
      route ? [{ id: route.id, points: route.path, color: routeColor(route), width: 7 }] : [],
    [route],
  );
  const markers = useMemo(() => {
    const list: StreetMarker[] = [];
    if (userLocation) list.push({ kind: 'user', point: userLocation });
    if (destination) list.push({ kind: 'to', point: destination, label: 'Tu destino' });
    if (nearest) list.push({ kind: 'ride', point: nearest.point, label: 'Bájate aquí' });
    return list;
  }, [destination, nearest, userLocation]);
  const focus = useMemo(() => {
    if (destination && nearest) return [destination, nearest.point];
    if (userLocation && userNearest) return [userLocation, userNearest.point];
    return null;
  }, [destination, nearest, userLocation, userNearest]);

  useEffect(() => {
    if (!destination) return;
    const frame = window.requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [destination]);

  if (error) {
    return (
      <div className="view dropoff-view detail-state">
        <ErrorState message={error} onRetry={() => setAttempt((value) => value + 1)} />
      </div>
    );
  }

  if (!route) {
    return (
      <div className="view dropoff-view detail-state">
        <h1 className="sr-only">¿Dónde me bajo?</h1>
        <div className="skeleton-map" />
        <LoadingBlock lines={2} />
      </div>
    );
  }

  const pick = (point: LatLng) => {
    setDestination(point);
    clearMessage();
  };

  return (
    <div className="view dropoff-view">
      <h1 className="sr-only">¿Dónde me bajo?</h1>

      <div className="big-map">
        <StreetMap
          paths={paths}
          markers={markers}
          view={route.path}
          focus={focus}
          onPick={pick}
          ariaLabel={`Mapa de la ruta ${route.shortName}. Toca tu destino para saber dónde bajarte.`}
          sketch={
            <RouteMap
              route={route}
              color={routeColor(route)}
              destination={destination}
              nearest={nearest?.point ?? null}
              userLocation={userLocation}
              showEnds={false}
              markerLabels={false}
              onPick={pick}
              ariaLabel={`Esquema de la ruta ${route.shortName}. Toca tu destino.`}
            />
          }
        />
        {destination ? null : (
          <span className="map-hint">
            <PinIcon size={15} />
            Toca a dónde vas
          </span>
        )}
        <button
          type="button"
          className="map-locate"
          onClick={locate}
          disabled={locating}
          aria-label={locating ? 'Buscando tu ubicación' : 'Usar mi ubicación'}
          title="Usar mi ubicación"
        >
          <LocateIcon size={20} />
        </button>
      </div>

      <div className="map-panel">
        {destination && nearest ? (
          <section className="dropoff-result" ref={resultRef} aria-live="polite">
            <span className="eyebrow">Pide la bajada en</span>
            <h2>{street ? street.name : 'El punto marcado'}</h2>
            <p className="dropoff-distance">
              {street?.cross ? `Cerca de ${street.cross}. ` : ''}
              Quedas a {formatMeters(nearest.distanceMeters)} de tu destino en línea recta.
              {reference ? ` Referencia: ${reference.stop.name}.` : ''}
            </p>
            {nearest.distanceMeters > 700 ? (
              <InfoNote tone="warning">
                Esta ruta no pasa cerca de tu destino. En{' '}
                <a href="#/viaje">¿Cómo llego?</a> puedes ver si otra te deja mejor.
              </InfoNote>
            ) : null}
            <button type="button" className="text-button" onClick={() => setDestination(null)}>
              Elegir otro destino
            </button>
          </section>
        ) : (
          <p className="dropoff-help">
            Toca tu destino en el mapa y te decimos en qué calle bajarte de la ruta{' '}
            {route.shortName}.
          </p>
        )}

        {userLocation && userNearest ? (
          <p className="small-muted">
            Estás a {formatMeters(userNearest.distanceMeters)} de donde pasa la ruta.
          </p>
        ) : null}
        {message ? <p className="small-muted">{message}</p> : null}

        <p className="footnote">
          {street ? `Calle según OpenStreetMap: ${streetText(street)}. ` : ''}
          Es aproximado: confirma con el chofer. Tu ubicación no se guarda.
        </p>
      </div>
    </div>
  );
}
