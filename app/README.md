# Malla — app

PWA de Tampico, Ciudad Madero y Altamira: red social local y mapa de rutas públicas. Lo
social usa Supabase; Rutas Públicas funciona sin cuenta y sin servidor.

Abajo hay tres iconos: **Explorar** (el ojo: lo más movido de quien no sigues), **Inicio** (la
casita, donde abre la app: lo tuyo, tus grupos y las cuentas que sigues) y **Perfil**, donde está
**Crear**. La lupa busca en todo (`src/lib/search.ts`, con las mismas reglas que `private.score` en la
base). Rutas Públicas, Marketplace, Tus páginas y Grupos están en el menú; noticias, guías y preguntas, en Notas de la app.

Al instalarla revisa la zona (`src/lib/zone.ts`): fuera de las tres ciudades ofrece ser pionero. En
el teléfono solo queda guardado si estás dentro o fuera.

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
bun run test         # reglas de seguridad de la base, en un Postgres en memoria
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

## Servidor

1. En un proyecto nuevo de Supabase, corre una vez y en orden los archivos de
   [`../supabase/migrations`](../supabase/migrations) en el SQL Editor.
2. Activa Google en Authentication → Providers. En URL Configuration agrega la dirección de la
   app, `http://localhost:5173/` y `mx.malla.prueba://entrar` (el APK).
3. Crea `app/.env.local` (fuera de git) con la URL y la llave **pública** (`sb_publishable_…`):

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_KEY=sb_publishable_xxxx
   ```

4. Para moderar, entra una vez a Malla y corre
   `insert into private.moderators select id from public.profiles where handle = 'tu_usuario';`

La llave pública se ve en la app y no es un secreto: los permisos están en las reglas de la
base, que `bun run test` comprueba. La llave secreta nunca va en la app ni en git. Sin
`.env.local` la app compila, pero avisa que la red social no está conectada.

Para probar sin cuentas: `node tests/servidor.mjs` imita a Supabase en `localhost:54321`.

Topes por persona: 20 publicaciones al día, 60 comentarios por hora y 200 fotos. Las fotos se
reducen a 1440 px y pierden sus datos ocultos antes de subir (`src/lib/photo.ts`).

## Rutas de la interfaz

Se usa hash routing para que funcione en hosting estático sin rewrites: `#/` (Explorar),
`#/inicio`, `#/perfil`, `#/perfil/<usuario>`, `#/entrar`, `#/crear`, `#/publicar`, `#/editar`, `#/grupos`, `#/buzon`, `#/administrar`, `#/reportes`, `#/reglas`, `#/zona`, `#/pionero`, `#/publicacion/<id>`, `#/historia/<id>`,
`#/marketplace`, `#/novedades`, `#/rutas` y `#/rutas/<id>` (abre el mapa con esa ruta). Las
direcciones viejas (`#/viaje`, `#/mapa`, `#/guardadas`, `#/bajada/<id>`) llevan a Rutas Públicas. La lista completa está en
`src/lib/router.ts`.

## Publicaciones

Tres formatos: 16:9, 1:1 y 3:4; las historias, 9:16. En las listas cada foto se recorta al más
cercano (`feedRatio`, en `src/lib/social.ts`) y al abrirla se ve completa. El lugar es
opcional y abre Google Maps. En los grupos se puede publicar solo texto.

## Rutas Públicas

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

- Sin cookies de rastreo ni analítica. Lo que se guarda de cada cuenta está en `#/reglas`.
- Las rutas fijadas viven en `localStorage` (`malla:saved:v1`).
- OpenFreeMap recibe la dirección IP y la zona del mapa que se está viendo.
- La ubicación se pide para saber si estás en la zona y al abrir Rutas Públicas. No se guarda ni se
  envía; solo se publica un punto si la persona lo marca en un lugar.
- Lo que se escribe en el buscador se resuelve en el teléfono.

## Aviso

Malla no es una app oficial de transporte ni de ningún ayuntamiento. Los datos de las
rutas se extrajeron de Rutadirecta y están en revisión. Rutas Públicas muestra
**“Datos en revisión”**.

## Créditos

- Tipografía [Archivo](https://github.com/Omnibus-Type/Archivo) de Omnibus-Type,
  bajo SIL Open Font License 1.1. La licencia vive en
  [`src/assets/archivo-OFL.txt`](src/assets/archivo-OFL.txt).
- Mapa: © [OpenStreetMap](https://www.openstreetmap.org/copyright), OpenMapTiles y
  [OpenFreeMap](https://openfreemap.org); dibujado con [MapLibre](https://maplibre.org).
- Datos de rutas: [Rutadirecta](https://rutadirecta.com/city/tampico.tamaulipas).

