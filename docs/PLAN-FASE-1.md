# Plan de Fase 1 — Malla Rutas

> Revisado el 2026-12-14. El prototipo ya está construido en [`app/`](../app/README.md);
> falta la verificación de campo de los datos.
>
> **Cambios del 2026-12-26:** el mapa de calles pasó a ser la vista principal y el esquema
> quedó como respaldo sin conexión; existe “¿Cómo llego?” para rutas directas; ya no se
> levantan puntos de referencia. Donde este plan diga otra cosa, manda `PROGRESO.md`.

## 0. La decisión

La fase 1 no es la red social. Es **Malla Rutas**: una PWA estática con las rutas de
transporte de la Zona Metropolitana del Sur de Tamaulipas (Tampico, Ciudad Madero y
Altamira).

Por qué:

- Es útil desde el primer día, sin efecto de red.
- No necesita backend, cuentas, SMS ni moderación.
- Cuesta casi nada: dominio + hosting estático gratuito.
- Le da a Malla una audiencia antes de pedirle a la gente que se registre.
- Demuestra la tesis ("herramienta, no escaparate") con hechos, no con un manifiesto.

Lo que **no** significa:

- No significa "sin hosting": la app se publica en Cloudflare Pages o GitHub Pages (gratis).
- No significa "sin mantenimiento": los datos de rutas son el producto y hay que actualizarlos.
- No significa cancelar marketplace, mensajes ni verificación: se posponen hasta que haya
  comunidad y financiamiento.

## 1. Alcance de la fase 1

| Incluye | No incluye (todavía) |
|---|---|
| Las 140 rutas con geometría; 10–15 con datos verificados | Datos completos de las 140 |
| Lista, búsqueda y detalle de ruta | Planificador con transbordos |
| Esquema de línea + puntos de referencia | Mapa geográfico completo |
| "¿Dónde me bajo?" calculado sobre el trazado | Tiempo real / GPS de unidades |
| Horarios y frecuencia cuando se confirmen | Tarifa: varía por ruta y zona; no se publica sin verificarla |
| Guardar rutas en el teléfono | Feed social |
| "Cerca de mí" puntual | Marketplace y mensajes |
| Reportar cambio por WhatsApp/correo | Verificación por SMS |
| Novedades y roadmap | Apps nativas |
| Offline (app + datos + esquemas) | |

## 2. Pantallas

1. **Rutas** (herramienta): buscador por número, colonia, calle o referencia; lista de
   líneas.
2. **Detalle de ruta**: nombre, operador, frecuencia y horario cuando existan, esquema de
   referencias, "cómo se aborda", "guardar", "reportar cambio", "última verificación".
   La tarifa solo se explica como variable; no se publica un precio sin verificar.
3. **Mapa**: esquema de la línea y sus referencias; mapa geográfico opcional.
4. **¿Dónde me bajo?**: eliges un destino; la app marca el punto más cercano del trazado
   y la referencia más próxima.
5. **Guardadas**: rutas favoritas, en el teléfono.
6. **Novedades**: changelog, roadmap, "apoya el proyecto", "reporta".
7. **Ajustes/Acerca de**: fuentes, privacidad, licencia, versión, aviso "no oficial".

El prototipo ya viste el **shell de Malla**: barra inferior **Feed · Grupos ·
Marketplace · Perfil** y menú lateral de herramientas. En la fase 1 solo **Rutas** está
activa; Feed, Grupos, Marketplace y Perfil son pantallas de "En proceso" con una
explicación de lo que falta, no funcionalidad ni botones muertos. Dentro de Rutas, las
pestañas son **Lista · Mapa · Guardadas · Novedades**.

El Feed abre con cuatro **publicaciones de muestra de Malla** (arte propio en verde,
rojo, mostaza y negro) que anuncian lo que ya funciona y enlazan a la herramienta. No
tienen likes, comentarios ni métricas inventadas: son la vista previa del feed, no
contenido de usuarios.

## 3. Los datos

El producto es el JSON, no la pantalla.

- `data/zona-metropolitana-sur-tamaulipas/index.json`: zona, fuente, stats y una entrada
  por ruta para pintar la lista sin abrir cada archivo.
- `data/zona-metropolitana-sur-tamaulipas/rutas/<id>.json`: un archivo autocontenido por
  ruta (trazado, referencias, horario, verificación; la tarifa queda reservada hasta
  verificarla).
- `data/schema/`: esquemas JSON para validar y documentar.
- `data/README.md`: reglas para editar a mano o con IA.
- `scripts/fetch-rutadirecta.mjs`: actualiza la geometría sin borrar el trabajo manual.
- `scripts/validate.mjs`: revisa estructura y consistencia antes de publicar.
- La app carga `index.json` al arrancar y el archivo de la ruta solo al abrirla.
- Actualizar una ruta **no requiere recompilar** la app.
- Cada línea muestra "Actualizado: [fecha]" y un botón de reporte.
- Reportes sin backend: enlace de WhatsApp/correo con texto prellenado.
- Revisión mensual; si una línea no se puede verificar, se marca como "en revisión".

### La decisión clave: no hay paradas formales

En Tampico y Ciudad Madero el microbús o la combi se detiene en la esquina que le pides.
No hay paradas señalizadas con nombre ni horario. Por eso `stops` **no es una lista de
paradas oficiales**, sino **puntos de referencia** (`corner`, `landmark`, `formal`,
`terminal`). La app calcula el punto de bajada más cercano al destino sobre el trazado y
lo nombra con la referencia más próxima. Si no hay referencia, dice "punto aproximado" y
la calle. Nunca inventa una parada.

Eso reduce el trabajo: no hay que reconstruir 140 listas de paradas que no existen. Hay
que levantar referencias útiles para 10–15 rutas y dejar que la geometría haga el resto.

### Fuente y estado actual

La fuente es [Rutadirecta](https://rutadirecta.com/city/tampico.tamaulipas). Se
extrajeron **140 rutas y 13,019 puntos de geometría** el 2026-12-14, normalizados en
`data/zona-metropolitana-sur-tamaulipas/` (un JSON por ruta + `index.json`).

La fuente **no publica referencias de bajada, horarios ni tarifas para Tampico**: solo el
trazado. Por eso las 140 rutas están con `stops: []`, `boardingNotes: null` y
`dataQuality.stops: "missing"`. El siguiente trabajo es elegir 10–15 rutas principales y
levantar referencias, horarios y frecuencia a mano, verificándolos con choferes o usuarios.
La tarifa se deja fuera hasta tener un dato confiable, porque cambia según la ruta y la
zona. No hay que llenar las 140 antes de lanzar.

Los scripts `scripts/fetch-rutadirecta.mjs`, `scripts/build-catalog.mjs` y
`scripts/validate.mjs` permiten actualizar, catalogar y revisar los datos sin
dependencias. El primero conserva las ediciones manuales (referencias, `boardingNotes`,
tarifas, horarios, verificación y notas) al volver a correr.

## 4. Offline

| Sin internet | Necesita internet |
|---|---|
| Abrir la app instalada | Primera instalación |
| Ver rutas, referencias y esquemas cacheados | Actualizar datos |
| Buscar y guardar rutas | Reportar un cambio |
| "¿Dónde me bajo?" (GPS puntual del teléfono) | Mapa geográfico (si se usa) |

El service worker precachea app + JSON + SVG de esquemas. El mapa geográfico, si existe,
se cachea solo para la ZMST y en zooms bajos.

## 5. Arquitectura

- **Vite + React + TypeScript**, PWA con `vite-plugin-pwa`.
- **Sin backend.** JSON estático + `localStorage`/IndexedDB para guardadas.
- **Esquemas** de línea y referencias en SVG generados desde el JSON (no imágenes pesadas).
- **Mapa opcional:** MapLibre + tiles OSM/Protomaps.
- **Hosting:** Cloudflare Pages o GitHub Pages. Dominio propio.
- **Analítica:** Cloudflare Web Analytics o ninguna. Sin cookies.
- El día que llegue la capa social se evalúa Next.js + Postgres como app aparte o
  migración; Malla Rutas no se reescribe.

## 6. Diseño

- Shell móvil de ~430 px, centrado en escritorio. Fondo papel cálido, tinta negra, un
  acento rojo y nada más.
- De Snapmatic se toma la idea de una pieza visual a sangre (aquí el mapa o el esquema),
  tipografía grande, líneas finas y cromo mínimo. No se copian logo, assets ni feed.
- Tipografía Archivo; iconos de línea; sin degradados, neón ni tarjetas anidadas.
- Móvil primero, gama baja, 3G. Sin animaciones que cuesten.
- El esquema de línea es la vista principal; el mapa geográfico no es obligatorio.
- Los temas por zona serán tokens, no rediseños.

## 7. Presentación al público

La maqueta y la demo son lo mismo: una PWA navegable con las 140 rutas y 10–15 con
referencias verificadas.

- La app abre directo en **Rutas**, sin landing ni hero.
- Etiqueta visible: **"Prototipo · datos en revisión"**.
- Pitch corto en el manifest y al compartir: "Las rutas de Tampico, Madero y Altamira.
  Gratis, sin cuentas y sin anuncios."
- QR + enlace.
- Botón "¿Qué ruta falta?" y "Reportar cambio".
- No pedir registro, no pedir ubicación, no pedir dinero.

## 8. Roadmap

| Versión | Qué |
|---|---|
| 1.0 | 140 rutas, búsqueda, "¿dónde me bajo?", guardadas, offline, novedades |
| 1.1 | Referencias verificadas en 10–15 rutas, planificador con transbordos, mapa geográfico |
| 1.2 | Reportes comunitarios, "confianza del dato", más zonas |
| 2.0 | Cuentas + verificación por teléfono + feed + etiqueta de actividad |
| 2.5 | Marketplace con verificación de vendedor |
| 3.0 | Mensajería 1:1 |
| 4.0 | Otras zonas, temas, apps nativas, mesh exploratorio |

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| Referencia incorrecta | Verificación con choferes/usuarios, fecha visible, reporte fácil |
| Prometer paradas que no existen | Modelo de referencias + cálculo del punto de bajada; nunca inventar paradas |
| Se ve como "otra app de rutas" | Roadmap visible y marca Malla |
| Mantenimiento | 10–15 líneas verificadas, revisión mensual, JSON simple |
| Fuente legal | Acreditar, verificar, no copiar mapas/imágenes, aviso "no oficial" |
| Distribución | QR en bases y negocios concurridos, grupos de WhatsApp, voz a voz |
| Expectativa social | "Novedades" explica qué viene y por qué |

## 10. Criterios de éxito

- 300 instalaciones en la ZMST en 8 semanas.
- 100 usuarios semanales.
- 40% guarda al menos una ruta.
- 20 reportes de rutas (señal de uso real).
- 10 entrevistas de campo.
- Cero anuncios.

## 11. Decisiones tomadas y pendientes

Tomadas:

1. **Puntos de referencia**, no paradas oficiales (`corner`, `landmark`, `formal`,
   `terminal`). La app calcula el punto de bajada sobre el trazado.
2. **14 rutas prioritarias** elegidas por cobertura (Tampico, Madero, Altamira,
   boulevard, playa, aeropuerto, centrales, UAT). Viven en
   `data/zona-metropolitana-sur-tamaulipas/seleccion.json`.
3. **Esquema primero**; mapa geográfico después, si hace falta.
4. **Nombre:** “Malla - Rutas de la zona”.
5. **Stack:** Vite + React + TypeScript + PWA, sin backend.

Pendiente:

1. Recorrer las 14 rutas y levantar referencias reales, frecuencia y horario. La tarifa se
   agrega solo cuando haya un dato confiable; mientras tanto se explica que varía.
2. Confirmar un teléfono Android/iPhone para probar la instalación y el offline.
3. Aprobar el plan de gastos de hosting/dominio.
4. Publicar la demo con la etiqueta “Prototipo · datos en revisión”.
