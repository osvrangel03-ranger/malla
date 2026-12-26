// Se carga aparte (import dinámico) para que la app abra rápido aunque el mapa pese.
import { AttributionControl, Map, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

setWorkerUrl(workerUrl);

export { AttributionControl, Map, Marker, NavigationControl };
