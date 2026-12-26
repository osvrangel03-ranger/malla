import { useEffect, useMemo, useRef, useState } from 'react';
import type { LatLng, RouteDetail, RouteIndexEntry } from '../types';
import { loadRoute } from '../lib/data';
import { formatMeters, KIND_LABEL } from '../lib/format';
import { routeColor } from '../lib/colors';
import { haversine, nearestPointOnPath, nearestStop } from '../lib/geo';
import { LocateIcon, PinIcon } from '../components/Icons';
import { RouteMap } from '../components/RouteMap';
import { ErrorState, InfoNote, LoadingBlock } from '../components/ui';

type DropoffViewProps = {
  entry: RouteIndexEntry;
};

type GeoStatus = 'idle' | 'loading' | 'error';

export function DropoffView({ entry }: DropoffViewProps) {
  const [route, setRoute] = useState<RouteDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [destination, setDestination] = useState<LatLng | null>(null);
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle');
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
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

  const nearest = useMemo(() => {
    if (!route || !destination) return null;
    return nearestPointOnPath(destination, route.path);
  }, [route, destination]);

  const nearestRef = useMemo(() => {
    if (!route || !destination || !nearest) return null;
    // La referencia se elige por cercanía al punto de bajada, pero la distancia que
    // mostramos es la que falta desde ella hasta el destino.
    const found = nearestStop(route.stops, nearest.point);
    if (!found) return null;
    return {
      stop: found.stop,
      distanceMeters: haversine(destination, [found.stop.lat, found.stop.lng]),
    };
  }, [route, destination, nearest]);

  const userNearest = useMemo(() => {
    if (!route || !userLocation) return null;
    return nearestPointOnPath(userLocation, route.path);
  }, [route, userLocation]);

  useEffect(() => {
    if (!destination) return;
    const frame = window.requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [destination]);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setGeoStatus('error');
      setGeoMessage('Este navegador no permite usar la ubicación. Toca el mapa.');
      return;
    }
    setGeoStatus('loading');
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation([position.coords.latitude, position.coords.longitude]);
        setGeoStatus('idle');
      },
      (geoError) => {
        setGeoStatus('error');
        setGeoMessage(
          geoError.code === geoError.PERMISSION_DENIED
            ? 'No diste permiso de ubicación. Puedes tocar el mapa.'
            : geoError.code === geoError.TIMEOUT
              ? 'La ubicación tardó demasiado. Intenta otra vez o toca el mapa.'
              : 'No se pudo obtener tu ubicación. Toca el mapa.',
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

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
        <h1>¿Dónde me bajo?</h1>
        <div className="skeleton-map" />
        <LoadingBlock lines={2} />
      </div>
    );
  }

  const color = routeColor(route);

  return (
    <div className="view dropoff-view">
      <header className="page-head page-head-tight">
        <h1>¿Dónde me bajo?</h1>
        <p>Toca tu destino en el mapa.</p>
      </header>

      <div className={`dropoff-map ${destination ? 'has-result' : ''}`}>
        <RouteMap
          route={route}
          color={color}
          destination={destination}
          nearest={nearest?.point ?? null}
          userLocation={userLocation}
          showEnds={false}
          destinationLabel={null}
          markerLabels={false}
          onPick={(point) => {
            setDestination(point);
            setGeoMessage(null);
          }}
          ariaLabel={`Mapa de la ruta ${route.shortName}. Toca tu destino para calcular dónde bajarte.`}
        />
        {!destination ? (
          <span className="map-hint">
            <PinIcon size={15} />
            Toca tu destino
          </span>
        ) : (
          <span className="map-route-tag">Ruta {route.shortName}</span>
        )}
        <button
          type="button"
          className="map-locate"
          onClick={handleLocate}
          disabled={geoStatus === 'loading'}
          aria-label={geoStatus === 'loading' ? 'Buscando tu ubicación' : 'Usar mi ubicación'}
          title="Usar mi ubicación"
        >
          <LocateIcon size={20} />
        </button>
      </div>

      {destination && nearest ? (
        <section className="dropoff-result" ref={resultRef} aria-live="polite">
          <span className="eyebrow">{nearestRef ? 'Bájate aquí' : 'Punto aproximado'}</span>
          <h2>{nearestRef ? nearestRef.stop.name : 'Sobre la ruta'}</h2>
          <p className="dropoff-distance">
            {nearestRef
              ? `${KIND_LABEL[nearestRef.stop.kind ?? 'corner']} · a ${formatMeters(
                  nearestRef.distanceMeters,
                )} de tu destino`
              : `A ${formatMeters(
                  nearest.distanceMeters,
                )} de tu destino. Aún no hay una referencia levantada aquí.`}
          </p>
          {nearest.distanceMeters > 700 ? (
            <InfoNote tone="warning">
              Tu destino está lejos del trazado. Puede que otra ruta te acerque más.
            </InfoNote>
          ) : null}
          <button type="button" className="text-button" onClick={() => setDestination(null)}>
            Elegir otro punto
          </button>
        </section>
      ) : (
        <p className="dropoff-help">
          Buscamos el punto más cercano sobre el trazado y te decimos la referencia más
          próxima. No necesitas escribir una dirección.
        </p>
      )}

      {userLocation && userNearest ? (
        <p className="small-muted">
          Estás a {formatMeters(userNearest.distanceMeters)} del trazado. El punto azul en el
          mapa es tu ubicación.
        </p>
      ) : null}
      {geoMessage ? <p className="small-muted">{geoMessage}</p> : null}

      <p className="footnote">
        El cálculo es local y aproximado. No reemplaza tu criterio ni lo que te diga el
        chofer. Tu ubicación no se guarda.
      </p>
    </div>
  );
}
