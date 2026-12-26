# Malla Rutas — app

PWA estática de las rutas de la Zona Metropolitana del Sur de Tamaulipas
(Tampico, Ciudad Madero y Altamira). No tiene backend, cuentas ni anuncios.

La interfaz ya viste el shell completo de Malla: barra inferior **Feed · Grupos · Rutas ·
Marketplace · Perfil** y un menú lateral de herramientas. La única herramienta activa
son las rutas; las demás se muestran como **“En proceso”** con una explicación, sin
botones muertos. La app abre en Feed, con acceso directo a Rutas.

El Feed abre con cuatro **publicaciones de muestra de Malla**: una vista real del
mapa de la zona, texto, lugar y un enlace a la herramienta. No hay likes, comentarios ni métricas
inventadas; la pantalla se marca como vista previa y aclara que por ahora solo publica
Malla.

La fuente de verdad de los datos **no** está aquí: vive en
[`../data/zona-metropolitana-sur-tamaulipas`](../data/zona-metropolitana-sur-tamaulipas).
Este proyecto solo la copia a `public/data` antes de arrancar o compilar.

## Requisitos

- [Bun](https://bun.sh) (recomendado) o Node 20+.
- Windows, macOS o Linux.

## Comandos

```bash
bun install          # una vez
bun run dev          # sincroniza datos y abre http://localhost:5173
bun run build        # datos + typecheck + build de producción en dist/
bun run preview      # sirve dist/ en http://localhost:4173
bun run typecheck    # solo TypeScript
bun run icons        # regenera los PNG del icono desde los SVG
bun run feed         # regenera las imágenes del feed (internet y Edge o Chrome)
```

`predev`/`prebuild` no se usan: la sincronización está dentro de los scripts para que
`bun run build` siempre compile con los datos más recientes.

## Estructura

```
app/
├── index.html
├── public/              iconos y manifest base
├── scripts/
│   ├── sync-data.mjs    copia ../data a public/data
│   └── generate-icons.mjs
├── src/
│   ├── App.tsx          shell, rutas hash y estados de carga
│   ├── types.ts         tipos del JSON de rutas
│   ├── components/      navegación, menú, tarjetas, SVG, avisos
│   ├── lib/             datos, geo, formato, router, guardadas
│   └── views/           Feed, grupos, marketplace, perfil, rutas, detalle, mapa…
└── vite.config.ts       PWA (manifest + service worker)
```

## Cómo funcionan los datos

1. Editas un JSON en `../data/zona-metropolitana-sur-tamaulipas/`.
2. Corres `node ../scripts/validate.mjs` (desde la raíz del repo).
3. `bun run dev` o `bun run build` copian todo a `public/data`.

`public/data` es generado y está en `.gitignore`. No lo edites a mano.

La app carga `index.json` al arrancar y el archivo de una ruta solo al abrirla.
`trazados.json` junta todos los recorridos para “¿Cómo llego?”; lo genera `sync-data.mjs`.

## Mapa

`StreetMap` usa MapLibre con un estilo propio (`src/lib/mapStyle.ts`) sobre los mosaicos
públicos de [OpenFreeMap](https://openfreemap.org), sin clave ni cuenta. El servicio es
gratuito y sin garantía. Mientras carga, o si no hay señal ni zona guardada, se ve el
esquema SVG. Los edificios dependen de lo que haya en OpenStreetMap: en el centro de
Tampico hay muchos y en otras colonias casi ninguno. Cualquiera puede agregarlos ahí.

## Rutas de la interfaz

Se usa hash routing para que funcione en hosting estático sin rewrites:

- `#/` (Feed), `#/grupos`, `#/marketplace`, `#/perfil`
- `#/rutas`
- `#/rutas/<id>`
- `#/bajada/<id>`
- `#/viaje` (¿Cómo llego?)
- `#/mapa`
- `#/guardadas`
- `#/novedades`

Dentro de Rutas, las pestañas **Rutas · ¿Cómo llego? · Mapa · Guardadas · Novedades**
viven bajo la misma herramienta. El menú lateral ☰ está en todas las pantallas menos en el
detalle y “¿Dónde me bajo?”, que llevan botón de regreso.

## ¿Dónde me bajo?

No hay paradas formales en Tampico ni Madero. Al tocar el mapa, la app proyecta el punto
elegido sobre cada segmento del trazado, elige el más cercano y lee el nombre de esa calle
en el mosaico de OpenStreetMap (`src/lib/streets.ts`). Sin señal dice “el punto marcado”.
El cálculo es local y no guarda coordenadas.

## ¿Cómo llego?

Busca rutas que pasen a 500 m o menos de los dos puntos y las ordena por lo que se camina.
No calcula transbordos ni afirma el sentido: ese dato no está verificado y la app lo avisa.

## PWA y offline

`vite-plugin-pwa` precachea la app, el mapa, las imágenes y **todos** los JSON
(~3.5 MB). Las calles se guardan solo en las zonas ya vistas (hasta 500 archivos, 30 días). Después de la primera visita funciona sin internet. El service worker se
registra solo en producción.

### Nota sobre Windows

Workbox escribe un archivo temporal en el directorio temporal del sistema. En equipos
donde ese directorio está restringido, el build falla con `EPERM`. `vite.config.ts`
redirige `TEMP`/`TMP` a `app/.tmp` antes de compilar; esa carpeta está ignorada por git.

## Privacidad

- Sin cuentas, cookies de rastreo ni analítica.
- Las rutas guardadas viven en `localStorage` (`malla:saved:v1`).
- OpenFreeMap recibe la dirección IP y la zona del mapa que se está viendo.
- La ubicación solo se pide si el usuario toca “Usar mi ubicación” y no se almacena.

## Aviso

Malla no es una app oficial de transporte ni de ningún ayuntamiento. Los datos de las
rutas se extrajeron de Rutadirecta y están en revisión. El prototipo se muestra como
**“Prototipo · en construcción”** en las pestañas sociales y como
**“Prototipo · datos en revisión”** dentro de Rutas.

## Créditos

- Tipografía [Archivo](https://github.com/Omnibus-Type/Archivo) de Omnibus-Type,
  bajo SIL Open Font License 1.1. La licencia vive en
  [`src/assets/archivo-OFL.txt`](src/assets/archivo-OFL.txt).
- Mapa: © [OpenStreetMap](https://www.openstreetmap.org/copyright), OpenMapTiles y
  [OpenFreeMap](https://openfreemap.org); dibujado con [MapLibre](https://maplibre.org).
- Datos de rutas: [Rutadirecta](https://rutadirecta.com/city/tampico.tamaulipas).

