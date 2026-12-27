// Genera las imágenes del feed: vistas reales del mapa de la zona con el estilo de Malla.
// Uso: bun run feed [nombre...]   (necesita internet y Edge o Chrome)
// Mapa: © OpenStreetMap, OpenMapTiles y OpenFreeMap. El crédito se ve sobre cada imagen.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { routeColor } from '../src/lib/colors.ts';
import { buildMapStyle } from '../src/lib/mapStyle.ts';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.resolve(APP_DIR, '../data/zona-metropolitana-sur-tamaulipas');
const OUT = path.join(APP_DIR, 'public/feed');
const LIB = path.join(APP_DIR, 'node_modules/maplibre-gl/dist');
const BROWSER =
  process.env.BROWSER_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SIZE = 860;

const index = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
const featured = index.routes.filter((route) => route.featured).map((route) => route.id);
const byNumber = (number) => index.routes.filter((r) => r.shortName === number).map((r) => r.id);

// La luz cambia, el mapa no: mismas calles y edificios con otra paleta.
const MOODS = {
  dusk: {
    land: '#e9a58c', area: '#e29a86', green: '#a9a06f', sand: '#f4c79a', water: '#5b6fa8',
    road: '#ffd9bd', major: '#fff0c9', casing: '#cf8674', building: '#c9727a', text: '#40203f', halo: '#ffd9bd',
    sky: ['#4a4f9c', '#ff9f7a', '#ffc7a0'],
  },
  day: {
    land: '#efe9dc', area: '#e6e0d2', green: '#8fcb8b', sand: '#fbe3a1', water: '#2fb3d6',
    road: '#ffffff', major: '#ffd66b', casing: '#d3c9b3', building: '#d9d2c4', text: '#1f3540', halo: '#ffffff',
    sky: ['#2d8fd5', '#a7dcf3', '#e2f4fb'],
  },
  night: {
    land: '#1d2140', area: '#232850', green: '#1f3a4a', sand: '#3b3a5c', water: '#0f1430',
    road: '#3d4478', major: '#f0a24a', casing: '#161a35', building: '#4a4f8c', text: '#f3e9ff', halo: '#1d2140',
    sky: ['#080a1f', '#3a2f6b', '#3a2f6b'],
  },
};

function paintMood(style, mood) {
  if (!mood) return style;
  const m = MOODS[mood];
  for (const layer of style.layers) {
    const { id, type, paint } = layer;
    if (type === 'symbol') {
      paint['text-color'] = m.text;
      paint['text-halo-color'] = m.halo;
    } else if (type === 'background') paint['background-color'] = m.land;
    else if (type === 'fill-extrusion') {
      paint['fill-extrusion-color'] = m.building;
      paint['fill-extrusion-opacity'] = 1;
    } else if (id === 'water') paint['fill-color'] = m.water;
    else if (id === 'waterway') paint['line-color'] = m.water;
    else if (id === 'green' || id === 'park') paint['fill-color'] = m.green;
    else if (id === 'sand') paint['fill-color'] = m.sand;
    else if (type === 'fill') paint['fill-color'] = id === 'building' ? m.building : m.area;
    else if (id.endsWith('casing')) paint['line-color'] = m.casing;
    else if (id === 'road-major') paint['line-color'] = m.major;
    else if (type === 'line') paint['line-color'] = m.road;
  }
  style.sky = {
    'sky-color': m.sky[0],
    'horizon-color': m.sky[1],
    'fog-color': m.sky[2],
    'sky-horizon-blend': 0.85,
    'horizon-fog-blend': 0.6,
    'fog-ground-blend': 0.75,
  };
  return style;
}

const STORY = [720, 1280];
const ALL_SHOTS = [
  { file: 'centro', size: [900, 1200], mood: 'dusk', color: '#cf4425', center: [-97.8552, 22.2168], zoom: 16.2, pitch: 74, bearing: -28, ids: byNumber('7') },
  { file: 'zona', center: [-97.853, 22.255], zoom: 11.9, pitch: 0, bearing: 0, ids: featured },
  { file: 'playa', size: [1280, 640], mood: 'day', color: '#cf4425', center: [-97.8175, 22.2835], zoom: 14.6, pitch: 72, bearing: 62, ids: byNumber('7') },
  { file: 'altamira', size: [800, 1200], mood: 'night', color: '#ff5a36', center: [-97.9375, 22.3935], zoom: 15.6, pitch: 70, bearing: 24, ids: byNumber('53') },
  { file: 'historia-centro', size: STORY, mood: 'night', color: '#ff5a36', center: [-97.8552, 22.2168], zoom: 16, pitch: 68, bearing: -28, ids: byNumber('7') },
  { file: 'historia-playa', size: STORY, mood: 'dusk', color: '#cf4425', center: [-97.8175, 22.2835], zoom: 14.6, pitch: 68, bearing: 62, ids: byNumber('7') },
];
const wanted = process.argv.slice(2);
const SHOTS = wanted.length ? ALL_SHOTS.filter((shot) => wanted.includes(shot.file)) : ALL_SHOTS;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const page = `<!doctype html><link rel="stylesheet" href="/maplibre-gl.css">
<style>body{margin:0}#m{width:${SIZE}px;height:${SIZE}px}</style><div id="m"></div>
<script type="module">
import {Map,setWorkerUrl} from '/maplibre-gl.mjs';
setWorkerUrl('/maplibre-gl-worker.mjs');
window.shot=(s)=>new Promise((done,fail)=>{
  setTimeout(()=>fail(new Error('El mapa tardó demasiado')),25000);
  Object.assign(document.getElementById('m').style,{width:s.size[0]+'px',height:s.size[1]+'px'});
  const m=new Map({container:'m',style:s.style,center:s.center,zoom:s.zoom,pitch:s.pitch,maxPitch:85,bearing:s.bearing,attributionControl:false,interactive:false,fadeDuration:0,canvasContextAttributes:{preserveDrawingBuffer:true}});
  m.on('load',()=>{
    m.addSource('r',{type:'geojson',data:s.data});
    m.addLayer({id:'c',type:'line',source:'r',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':s.width+5}},'building');
    m.addLayer({id:'l',type:'line',source:'r',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-width':s.width}},'building');
    m.once('idle',()=>{const png=m.getCanvas().toDataURL('image/png');m.remove();done(png)});
  });
});
window.ready=true;
</script>`;

const server = http.createServer((request, response) => {
  if (request.url === '/') return response.setHeader('content-type', 'text/html').end(page);
  const file = path.join(LIB, path.basename(request.url.split('?')[0]));
  if (!fs.existsSync(file)) return response.writeHead(404).end();
  response.setHeader('content-type', file.endsWith('.css') ? 'text/css' : 'text/javascript');
  fs.createReadStream(file).pipe(response);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'malla-feed-'));
const browser = spawn(
  BROWSER,
  ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'],
  { stdio: 'ignore' },
);

try {
  let target;
  for (let i = 0; i < 40 && !target; i += 1) {
    await wait(250);
    target = await fetch('http://127.0.0.1:9334/json')
      .then((response) => response.json())
      .then((list) => list.find((item) => item.type === 'page'))
      .catch(() => null);
  }
  if (!target) throw new Error('No abrió el navegador.');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));
  let id = 0;
  const pending = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      id += 1;
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  };

  await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/` });
  for (let i = 0; i < 40 && !(await evaluate('window.ready===true')); i += 1) await wait(150);

  fs.mkdirSync(OUT, { recursive: true });
  for (const shot of SHOTS) {
    const size = shot.size ?? [SIZE, SIZE];
    const features = shot.ids.map((routeId) => {
      const route = JSON.parse(fs.readFileSync(path.join(DATA, `rutas/${routeId}.json`), 'utf8'));
      return {
        type: 'Feature',
        properties: { color: shot.color ?? routeColor(route) },
        geometry: { type: 'LineString', coordinates: route.path.map(([lat, lng]) => [lng, lat]) },
      };
    });
    const png = await evaluate(
      `shot(${JSON.stringify({
        ...shot,
        size,
        style: paintMood(buildMapStyle(), shot.mood),
        width: shot.ids.length > 1 ? 4 : 9,
        data: { type: 'FeatureCollection', features },
      })})`,
    );
    const file = path.join(OUT, `${shot.file}.webp`);
    await sharp(Buffer.from(png.split(',')[1], 'base64')).resize(...size).webp({ quality: 80 }).toFile(file);
    console.log(`  ${shot.file}.webp ${Math.round(fs.statSync(file).size / 1024)} KB`);
  }
  await send('Browser.close');
} finally {
  server.close();
  browser.kill();
  await wait(800);
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
process.exit(0);
