# Malla Rutas — app

PWA estática de las rutas de la Zona Metropolitana del Sur de Tamaulipas
(Tampico, Ciudad Madero y Altamira). No tiene backend, cuentas ni anuncios.

La app abre en **Explorar** (el ojo). Abajo solo hay tres iconos: **Tu gente** (la casita:
grupos y cuentas que sigues), **Explorar** y **Perfil**. Transporte y Marketplace están en el
menú de herramientas; las noticias y próximas actualizaciones, en el periódico de arriba.

Lo social es una **maqueta sin servidor** (`src/lib/social.ts`): las cuentas `.ejemplo` no son
personas, llevan la etiqueta “Ejemplo” y usan marcos grises. Los números de @malla empiezan en
cero. Me gusta, comentarios y seguidos se guardan solo en el teléfono
(`src/lib/socialState.ts`).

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
bun run lugares      # rehace el buscador de lugares (internet)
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
│   └── views/           explorar, casita, publicación, perfil, historia, transporte…
└── vite.config.ts       PWA (manifest + service worker)
```

## Cómo funcionan los datos

1. Editas un JSON en `../data/zona-metropolitana-sur-tamaulipas/`.
2. Corres `node ../scripts/validate.mjs` (desde la raíz del repo).
3. `bun run dev` o `bun run build` copian todo a `public/data`.

`public/data` es generado y está en `.gitignore`. No lo edites a mano.

La app carga tres archivos: `index.json` (la lista), `trazados.json` (los recorridos, lo arma
`sync-data.mjs`) y `lugares.json` (el buscador). La fuente no trae el recorrido de la ruta 102:
aparece en la lista y avisa.

`lugares.json` sale de OpenStreetMap con `bun run lugares`. Son colonias, comercios, escuelas y
calles. Los nombres vienen tal cual del mapa: si falta un lugar, se agrega en OpenStreetMap o en
`EXTRA`, dentro de `scripts/places.mjs`.

## Mapa

`StreetMap` usa MapLibre con un estilo propio (`src/lib/mapStyle.ts`) sobre los mosaicos
públicos de [OpenFreeMap](https://openfreemap.org), sin clave ni cuenta. El servicio es
gratuito y sin garantía. Mientras carga, o si no hay señal ni zona guardada, se ve el
esquema SVG. Los edificios dependen de lo que haya en OpenStreetMap: en el centro de
Tampico hay muchos y en otras colonias casi ninguno. Cualquiera puede agregarlos ahí.

## Rutas de la interfaz

Se usa hash routing para que funcione en hosting estático sin rewrites: `#/` (Explorar),
`#/inicio`, `#/perfil`, `#/perfil/<id>`, `#/publicacion/<id>`, `#/historia/<id>`,
`#/marketplace`, `#/novedades`, `#/rutas` y `#/rutas/<id>` (abre el mapa con esa ruta). Las
direcciones viejas (`#/viaje`, `#/mapa`, `#/guardadas`, `#/bajada/<id>`) llevan a Transporte.

## Publicaciones

Tres formatos: 16:9, 1:1 y 3:4; las historias, 9:16. En las listas cada foto se recorta al más
cercano (`feedRatio`, en `src/lib/social.ts`) y al abrirla se ve completa. El lugar es opcional.

## Transporte

Una sola pantalla (`TransitView`): mapa, de dónde sales y a dónde vas. Al entrar pide la
ubicación para abrir el mapa ahí. El icono de arriba a la derecha abre las 140 rutas con
buscador; tocar una la traza y dejarla presionada la fija arriba.

Recomienda rutas que pasen a 500 m o menos de los dos puntos, primero las que piden caminar
menos y dan menos vuelta (`src/lib/trip.ts`). No calcula transbordos ni afirma el sentido: ese
dato no está verificado y la app lo avisa. Aquí no hay paradas: dice en qué calle subirte y
bajarte, leída del mapa (`src/lib/streets.ts`).

## PWA y offline

`vite-plugin-pwa` precachea la app, el mapa, las imágenes y **todos** los JSON
(~3.3 MB). Las calles se guardan solo en las zonas ya vistas (hasta 500 archivos, 30 días). Después de la primera visita funciona sin internet. El service worker se
registra solo en producción.

### Nota sobre Windows

Workbox escribe un archivo temporal en el directorio temporal del sistema. En equipos
donde ese directorio está restringido, el build falla con `EPERM`. `vite.config.ts`
redirige `TEMP`/`TMP` a `app/.tmp` antes de compilar; esa carpeta está ignorada por git.

## APK de prueba

`bun run apk` compila la PWA y la mete en una app mínima de Android (`android/`), sin Gradle.
Necesita `JAVA_HOME` y `ANDROID_HOME` (con `build-tools` y una plataforma). El resultado queda
en `apk/`, fuera de git, firmado con la llave de depuración: sirve para probar, no para Google
Play. En el APK, "Compartir" copia una dirección interna que no abre en otros teléfonos.

## Privacidad

- Sin cuentas, cookies de rastreo ni analítica.
- Las rutas fijadas viven en `localStorage` (`malla:saved:v1`).
- OpenFreeMap recibe la dirección IP y la zona del mapa que se está viendo.
- La ubicación se pide al abrir Transporte o al tocar su botón. No se guarda ni se envía.
- Lo que se escribe en el buscador se resuelve en el teléfono.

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

