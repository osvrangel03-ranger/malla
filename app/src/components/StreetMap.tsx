import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import type { LatLng } from '../types';
import { boundsOf } from '../lib/geo';
import { BASEMAP_SOURCE, buildMapStyle } from '../lib/mapStyle';

export type StreetPath = {
  id: string;
  points: LatLng[];
  color: string;
  width?: number;
  dimmed?: boolean;
};

export type StreetMarker = {
  kind: 'from' | 'to' | 'ride' | 'user';
  point: LatLng;
  label?: string;
};

type StreetMapProps = {
  paths: StreetPath[];
  markers?: StreetMarker[];
  /** Zona que se ve al abrir. */
  view: LatLng[];
  /** Al cambiar, la cámara se acerca a estos puntos. */
  focus?: LatLng[] | null;
  onPick?: (point: LatLng) => void;
  onPathClick?: (id: string) => void;
  /** Dentro de una página larga: un dedo desplaza la página, dos mueven el mapa. */
  inPage?: boolean;
  /** Esquema sin conexión: se ve mientras carga el mapa o si no se puede cargar. */
  sketch: ReactNode;
  ariaLabel: string;
};

type Status = 'loading' | 'map' | 'sketch';

const ROUTES = 'malla-routes';
const LOCALE = {
  'NavigationControl.ZoomIn': 'Acercar',
  'NavigationControl.ZoomOut': 'Alejar',
  'NavigationControl.ResetBearing': 'Volver al norte',
  'AttributionControl.ToggleAttribution': 'Ver créditos del mapa',
  'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para acercar el mapa',
  'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para acercar el mapa',
  'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
};

function toBounds(points: LatLng[]): [[number, number], [number, number]] {
  const [minLat, minLng, maxLat, maxLng] = boundsOf(points);
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

function toFeatures(paths: StreetPath[]) {
  return {
    type: 'FeatureCollection' as const,
    features: paths.map((path) => ({
      type: 'Feature' as const,
      properties: {
        id: path.id,
        color: path.color,
        width: path.width ?? 6,
        opacity: path.dimmed ? 0.18 : 0.95,
      },
      geometry: {
        type: 'LineString' as const,
        coordinates: path.points.map(([lat, lng]) => [lng, lat]),
      },
    })),
  };
}

function markerElement(marker: StreetMarker): HTMLElement {
  const element = document.createElement('div');
  element.className = `map-pin map-pin--${marker.kind}`;
  if (marker.label) {
    const label = document.createElement('span');
    label.textContent = marker.label;
    element.append(label);
  }
  return element;
}

export function StreetMap(props: StreetMapProps) {
  const { paths, markers = [], focus, sketch, ariaLabel, inPage = false } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerClass = useRef<typeof Marker | null>(null);
  const placed = useRef<Marker[]>([]);
  const latest = useRef(props);
  latest.current = props;
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    let map: MapLibreMap | null = null;
    const container = containerRef.current;
    if (!container) return;
    setStatus('loading');

    import('../lib/maplibre')
      .then((library) => {
        if (!alive) return;
        markerClass.current = library.Marker;
        map = new library.Map({
          container,
          style: buildMapStyle(),
          bounds: toBounds(latest.current.view),
          fitBoundsOptions: { padding: 34 },
          maxZoom: 19,
          minZoom: 8,
          maxPitch: 65,
          attributionControl: false,
          cooperativeGestures: inPage,
          locale: LOCALE,
        });
        const created = map;
        created.addControl(new library.AttributionControl({ compact: true }), 'bottom-left');
        created.addControl(new library.NavigationControl({ visualizePitch: true }), 'top-right');
        created.getCanvas().setAttribute('aria-label', latest.current.ariaLabel);

        let failed = false;
        created.on('error', () => {
          failed = true;
        });
        created.on('load', () => {
          if (!alive) return;
          created.addSource(ROUTES, { type: 'geojson', data: toFeatures(latest.current.paths) });
          // Debajo de los edificios y los nombres: la calle se sigue leyendo.
          created.addLayer(
            {
              id: 'route-casing',
              type: 'line',
              source: ROUTES,
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: {
                'line-color': '#ffffff',
                'line-width': ['+', ['get', 'width'], 4],
                'line-opacity': ['get', 'opacity'],
              },
            },
            'building',
          );
          created.addLayer(
            {
              id: 'route-line',
              type: 'line',
              source: ROUTES,
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: {
                'line-color': ['get', 'color'],
                'line-width': ['get', 'width'],
                'line-opacity': ['get', 'opacity'],
              },
            },
            'building',
          );
          mapRef.current = created;
          // Sin señal el mapa "carga" vacío: solo se muestra si de verdad hay calles.
          created.once('idle', () => {
            if (!alive) return;
            const hasStreets =
              created.querySourceFeatures(BASEMAP_SOURCE, { sourceLayer: 'transportation' }).length > 0;
            setStatus(failed && !hasStreets ? 'sketch' : 'map');
          });
        });
        created.on('click', (event) => {
          const { onPick, onPathClick } = latest.current;
          onPick?.([event.lngLat.lat, event.lngLat.lng]);
          if (onPathClick && created.getLayer('route-line')) {
            const { x, y } = event.point;
            const hit = created.queryRenderedFeatures(
              [
                [x - 10, y - 10],
                [x + 10, y + 10],
              ],
              { layers: ['route-line'] },
            )[0];
            if (hit) onPathClick(String(hit.properties.id));
          }
        });
      })
      .catch(() => {
        // Sin WebGL o sin el archivo del mapa: queda el esquema.
        if (alive) setStatus('sketch');
      });

    const timer = window.setTimeout(() => {
      if (alive) setStatus((current) => (current === 'loading' ? 'sketch' : current));
    }, 12_000);

    return () => {
      alive = false;
      window.clearTimeout(timer);
      mapRef.current = null;
      placed.current = [];
      map?.remove();
    };
  }, [attempt, inPage]);

  useEffect(() => {
    if (status !== 'sketch') return;
    const retry = () => setAttempt((value) => value + 1);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [status]);

  useEffect(() => {
    if (status !== 'map') return;
    mapRef.current?.getSource<GeoJSONSource>(ROUTES)?.setData(toFeatures(paths));
  }, [paths, status]);

  useEffect(() => {
    const map = mapRef.current;
    const MarkerClass = markerClass.current;
    if (status !== 'map' || !map || !MarkerClass) return;
    for (const marker of placed.current) marker.remove();
    placed.current = markers.map((marker) =>
      new MarkerClass({ element: markerElement(marker), anchor: 'center' })
        .setLngLat([marker.point[1], marker.point[0]])
        .addTo(map),
    );
  }, [markers, status]);

  useEffect(() => {
    const map = mapRef.current;
    if (status !== 'map' || !map || !focus || focus.length === 0) return;
    map.fitBounds(toBounds(focus), {
      padding: { top: 64, right: 72, bottom: 88, left: 64 },
      maxZoom: 16.6,
      pitch: 45,
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900,
    });
  }, [focus, status]);

  return (
    <div className={`street-map is-${status}`}>
      <div ref={containerRef} className="street-map-canvas" role="region" aria-label={ariaLabel} />
      {status === 'map' ? null : (
        <div className="street-map-sketch">
          {sketch}
          <span className="street-map-note" role="status">
            {status === 'loading' ? 'Cargando calles…' : 'Sin mapa de calles · esquema'}
          </span>
        </div>
      )}
    </div>
  );
}
