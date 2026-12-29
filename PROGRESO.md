# RedSocial — Progreso

- **Estado:** activo
- **Inicio:** 2026-10-16
- **Última actualización:** 2026-12-29

## Objetivo

**Malla** (antes Colonia): red social local, con identidad real y cronología sin
algoritmo. La ciudad es la unidad; la plataforma es una herramienta para hacer cosas
(vender, conectar, enterarte de tu entorno), no un escaparate de atención.

## Hecho

- [x] Repo git creado y publicado: `github.com/osvrangel03-ranger/malla` (rama `main`)
- [x] `docs/VISION-Y-ALCANCE.md` — fase 0: qué es, para quién, qué entra y qué no
- [x] Renombrado de "Colonia" a "Malla"
- [x] Visión ampliada (dic 2026): zona metropolitana, verificación para vender,
      rutas de transporte, etiqueta de actividad y privacidad sin presencia
- [x] `docs/PLAN-FASE-1.md` — propuesta de fases, arquitectura y alcance
- [x] Rutas extraídas de Rutadirecta: **140 rutas y 13,019 puntos** normalizados en
      `data/zona-metropolitana-sur-tamaulipas/` (un archivo JSON por ruta)
- [x] `data/README.md` — esquema, reglas de edición y flujo de verificación
- [x] `scripts/fetch-rutadirecta.mjs` — actualización reproducible sin dependencias
- [x] `scripts/build-catalog.mjs` — genera `data/RUTAS.md` desde el índice
- [x] `scripts/validate.mjs` — validador de estructura y consistencia
- [x] Modelo de datos ajustado a la realidad local: `stops` son **puntos de referencia**
      (`corner`, `landmark`, `formal`, `terminal`), no paradas oficiales; se añadió
      `boardingNotes` para explicar cómo se aborda en cada ruta
- [x] `data/zona-metropolitana-sur-tamaulipas/seleccion.json` — 14 rutas prioritarias con
      criterio editorial; `scripts/apply-selection.mjs` marca `featured` y genera
      `docs/SELECCION-RUTAS.md`
- [x] PWA construida en `app/` (Vite + React + TypeScript + vite-plugin-pwa):
      Rutas, Mapa, Guardadas, Novedades, detalle y “¿Dónde me bajo?”
- [x] Datos sincronizados a la app (`app/scripts/sync-data.mjs`); service worker precachea
      161 archivos (~1.4 MB) para funcionar offline
- [x] Iconos PNG generados desde SVG (`app/scripts/generate-icons.mjs`)
- [x] **Rediseño visual (dic 2026):** shell móvil claro inspirado en Snapmatic —fondo
      papel, tinta negra, un acento rojo, tipografía Archivo, iconos de línea y mapas a
      sangre—; se quitaron el neón, los degradados, el hero y las tarjetas anidadas.
      Icono, manifest y `theme-color` actualizados al tema claro.
- [x] **Shell de identidad Malla (dic 2026):** barra inferior Feed · Grupos ·
      Marketplace · Perfil y menú lateral ☰ de herramientas. Rutas vive en `#/rutas`
      con pestañas Lista · Mapa · Guardadas · Novedades; Directorio, Reportes y Eventos
      se muestran como “En proceso” con explicación. Feed, Grupos, Marketplace y Perfil
      son avisos honestos de construcción, sin contenido de relleno ni botones muertos.
- [x] **Feed de muestra (dic 2026):** cuatro publicaciones de Malla con arte SVG propio
      en verde, rojo, mostaza y negro; autor, fecha y enlace real a la herramienta. Sin
      likes, comentarios ni métricas inventadas. La pantalla se marca como “Vista previa”
      y aclara que por ahora solo publica Malla.
- [x] Búsqueda por número/colonia/destino, guardadas en `localStorage` y proyección del
      destino sobre el trazado — verificado en navegador
- [x] `app/README.md` con comandos, arquitectura, créditos y notas de build
- [x] Verificación en navegador de las seis vistas a 430 px y 390×844: sin errores de
      consola, sin scroll horizontal y con guardadas persistentes. Lighthouse:
      accesibilidad 100, buenas prácticas 100, SEO 100
- [x] Verificación del shell social: Feed, Grupos, Marketplace, Perfil, menú lateral,
      avisos de “en proceso”, rutas bajo `#/rutas` y cierre del menú con Escape y clic
      fuera
- [x] Verificación del feed de muestra a 390×844: arte a sangre, publicaciones y enlaces,
      sin scroll horizontal ni errores de consola. Lighthouse 100/100/100
- [x] Prototipo guardado en git: commit local `35136d2`, rama `malla-rutas-fase-1`
      (sin subir a GitHub)
- [x] “¿Dónde me bajo?”: la distancia “de tu destino” ahora se mide desde la referencia
      hasta el destino (antes, hasta el trazado)
- [x] La tipografía Archivo se guarda para usarse sin conexión; probado en Edge con el
      servidor apagado
- [x] **Mapa real (26 dic 2026):** calles con nombre, comercios y edificios 3D con
      MapLibre y OpenFreeMap/OpenStreetMap, sin clave ni costo. Sin señal quedan las zonas
      ya vistas o el esquema. Probado en Edge a 390×844, con y sin conexión
- [x] **“¿Cómo llego?”:** marcas dos puntos y salen las rutas directas (hasta 500 m a pie
      por lado), con la calle donde subirte y bajarte. Sin transbordos
- [x] **Rediseño estilo Snapmatic de GTA 6:** foto a sangre, @malla, texto y lugar; barra
      inferior de solo iconos; tarjetas blancas sobre gris. Las imágenes del feed son vistas
      reales del mapa (`bun run feed`). Rutas ahora tiene icono en la barra inferior
- [x] APK de prueba (`bun run apk`): firma y contenido verificados; falta abrirlo en un
      teléfono
- [x] **Maqueta social 0.2 (26 dic 2026):** barra de casita · ojo · perfil; publicaciones que se
      abren en grande con me gusta, comentarios y compartir; perfiles, historia de Malla y
      periódico con noticias. Logo nuevo: “m” gruesa con punto rojo. Probado en Edge a 390 y
      340 px; falta en teléfono
- [x] **Malla 0.3 (26 dic 2026):** Transporte en una sola pantalla (mapa en tu ubicación, de dónde
      sales, a dónde vas, rutas recomendadas y menú derecho con búsqueda y pines); buscador de
      lugares sin conexión; fotos 16:9, 3:4 y 1:1; ubicación opcional; comentarios en tarjetas
- [x] **Malla 0.4, red social real (27 dic 2026):** entrar con Google, perfil, publicar fotos,
      me gusta, comentar, seguir, reportar, moderar y borrar la cuenta. 10 pruebas de seguridad
      de la base y el recorrido completo en Edge pasan contra un servidor de prueba local; falta
      el Supabase real y un teléfono
- [x] **Malla 0.5, comunidad (28 dic 2026):** Crear dentro del perfil y perfiles con publicaciones
      completas; páginas, grupos, verificados, historias de 24 horas con animación, Marketplace
      (buscar, filtrar, guardar, preguntar, WhatsApp), tres puntos con reporte, guías y preguntas,
      revisión de zona, pioneros y buzón de Malla. 22 pruebas de la base; recorrido completo en el
      navegador a 390 y 340 px con servidor de prueba. Base real actualizada y comprobada con la
      cuenta de Osvaldo en una prueba que se deshizo. Falta un teléfono
- [x] **Malla Beta 0.6, buscador (28 dic 2026):** la app abre en la casita, ahora al centro; el ojo
      va a la izquierda y ordena por lo más movido de quien no sigues; lupa que busca cuentas,
      publicaciones, lugares, artículos, grupos y rutas con errores, sinónimos y palabras a medias;
      Tus páginas y Notas de la app en el menú; icono anterior de rutas. 27 pruebas de la base,
      recorrido en navegador a 390 y 340 px y base real actualizada. Falta un teléfono
- [x] **Malla Beta 0.6.1, seguridad (28 dic 2026):** 35 pruebas de la base, 8 de ellas ataques
      (`app/tests/seguridad.test.mjs`): volverse moderador, darse verificado, leer el buzón o los
      reportes y tocar cuentas ajenas. En la base real modera solo la cuenta de Osvaldo, ninguna función
      escribe esa lista y Supabase marca 0 errores. Nuevo: nombres reservados para que nadie se haga
      pasar por Malla, suspendidos que no vuelven borrando su cuenta, lista cerrada de servidores con
      los que habla la app y aro de historia en publicaciones, comentarios, perfiles y buscador
- [x] **Malla Beta 0.6.2 (29 dic 2026):** el @ se elige una vez; el verificado se conserva al cambiar
      de nombre y a moderación le llega un aviso en Reportes; contador en los textos y freno a letras
      repetidas, comentarios iguales, más de 10 por minuto y más de 2 enlaces. 37 pruebas de la base.
      Migración `20261231000000_textos.sql` ya aplicada en la base real
- [x] **Rutas al nuevo Hospital del ISSSTE (29 dic 2026):** la 24 y la 4 redibujadas por Av. Las Torres
      con notas de Milenio; aviso con enlace en la 38, 1, 43, 29, 86 y 44 (`notice`), donde la prensa no
      da calles o no queda claro el número. La 26 volvió a su recorrido de siempre

## Pendiente

- [ ] Confirmar en la calle la 24 y la 4, y dibujar Circuito Norte, Aviación–Américas y Águila
      Echeverría. Falta saber cuáles son las 24 rutas que la prensa da por perdidas
- [ ] Poner el nuevo Hospital del ISSSTE en el buscador: OpenStreetMap todavía no lo trae
- [x] 0.7.0 publicada en GitHub Pages el 29 dic (APK, portada, privacidad y `version.json`), con
      permiso de Osvaldo después de probarla en su teléfono. Código en `main` desde el mismo día
- [ ] **Encender el filtro de fotos.** La clave de OpenAI ya está en Supabase y aprobó una foto real.
      Osvaldo decidió dejarlo apagado hasta que entre más gente y él lo pida. Antes, que todos tengan
      la 0.7.0; se enciende con `select private.start_photo_filter();`. Desde
      ahí, las versiones anteriores a la 0.6.3 no pueden subir fotos. Si OpenAI falla, lo nuevo
      espera en Reportes
- [x] **Avisos (0.7.0).** Migración `20270102000000_avisos.sql` ya aplicada. La
      app de Android pregunta cada 15 min o más (`NoticeJob.java`), sin Firebase; Android decide el
      momento y algunas marcas lo retrasan. Hasta 5 cosas salen por separado; más, un resumen y dos
      horas de descanso. Los me gusta dicen cuántos, no quién: así lo promete el aviso de privacidad.
      Vender exige WhatsApp (la base lo obliga); los números usados se guardan solo en el teléfono
- [ ] Conseguir el recorrido de la ruta 102 (la fuente lo trae vacío) y revisar la 33, que
      tiene un tramo recto de 8 km
- [x] **Supabase real (28 dic 2026):** proyecto gratuito `malla` creado, base y reglas corridas,
      acceso por correo apagado y direcciones de regreso puestas. La app ya lee de ahí
- [x] **Entrar con Google (28 dic 2026):** cliente OAuth web creado y activo en Supabase. Osvaldo
      entró con su cuenta, hizo su perfil y publicó una foto en el servidor real; ya es moderador
- [ ] Borrar en Google Cloud la primera clave secreta del cliente OAuth, que ya no se usa
- [x] **Página publicada (28 dic 2026):** https://osvrangel03-ranger.github.io/malla/ con la APK
      0.7.0, privacidad y reglas. Sale de la rama `gh-pages`: contenido de `web/` más la APK como
      `Malla-Beta.apk`. Para otra versión se cambian ambas y el número en `web/index.html`
      y en `web/version.json`. Desde la 0.6.3 la app lee ese archivo y avisa sola: `version` es la
      última y `minimum` la más vieja que aún sirve (por debajo, el aviso no se puede cerrar)
- [x] **Acceso abierto (28 dic 2026):** Osvaldo publicó la app en Google, ya dice En producción y no
      pide verificación por los permisos. Sin verificar la marca, Google muestra la dirección de Supabase
- [ ] Entrar con una cuenta que no sea la de Osvaldo desde la APK de la página
- [ ] Pedir permiso a Rutadirecta para usar sus datos antes del lanzamiento público
- [ ] Confirmar sentido, horario y frecuencia de las 14 rutas prioritarias (Rutadirecta no
      los publica). Las referencias de bajada ya no hacen falta: el mapa da la calle
- [ ] Decidir la tarifa solo cuando exista un dato confiable; por ahora la app explica
      que varía por ruta y zona y no muestra un precio incompleto
- [ ] Verificar trazados con choferes o usuarios de la zona
- [ ] Probar la PWA en un teléfono real (instalación, offline, tamaño táctil)
- [ ] Publicar la demo (Cloudflare Pages o GitHub Pages) con “Prototipo · datos en revisión”
- [x] Contacto para reportes de rutas: el buzón de Malla, dentro de la app
- [ ] Aprobar el plan de fase 1 y sus decisiones abiertas
- [ ] Cerrar el documento de visión (sigue como borrador para discusión)
- [ ] Definir presupuesto mensual de infraestructura

- [ ] Probar la 0.7.0 en teléfonos de otras marcas: avisos: ubicación, historias, Marketplace, buzón y lupa
- [ ] **Colonias:** el buscador trae 134, las de OpenStreetMap, y no busca por código postal.
      Propuesta: sumar el directorio de negocios del INEGI (DENUE), con calle, colonia, código y punto
- [ ] Con miles de publicaciones, guardar el texto ya preparado para buscar: hoy revisa las 1000
      más recientes
- [ ] Avisos en el teléfono cuando llegue un pionero o un mensaje (necesita Firebase); hoy se ve
      un punto rojo y un número dentro de la app
- [ ] Abrir la segunda ciudad cuando haya un pionero: hoy la app solo conoce esta zona
- [ ] Opcional: video de Snapmatic que Osvaldo quizá consiga, para afinar el perfil

## Decisiones

- **Sin Google Maps como buscador (28 dic 2026).** Sus condiciones prohíben mostrar sus lugares sobre
      un mapa que no sea de Google, y el nuestro es OpenStreetMap; además pide tarjeta. Tampoco
      Photon ni otro servicio en línea, por decisión de Osvaldo: solo la lista incluida (OpenStreetMap). Google Maps sigue abriéndose al tocar un lugar.
- **Solo Osvaldo da verificados (28 dic 2026).** Los da quien modera, y hoy modera solo su cuenta.
      Otro moderador se agrega a mano en Supabase, nunca desde la app; también podría dar verificados.
- **La casita es lo primero y el ojo es lo viral (28 dic 2026, Osvaldo).** Explorar ya no va por fecha:
      cuenta me gusta y comentarios de otras personas y baja con los días. Por eso se quitó
      “Sin algoritmo” del menú y se explica en Preguntas.
- **Páginas, grupos y verificados (28 dic 2026, Osvaldo).** Hay perfiles de persona, páginas y grupos
      locales. @malla es una página que manejan los moderadores. Los verificados los da Osvaldo.
- **Sin directorio, reportes del barrio ni eventos (28 dic 2026, Osvaldo).** Lo hace la comunidad con
      páginas y grupos; administrarlo pediría a alguien de tiempo completo.
- **Mensajes solo hacia Malla (28 dic 2026, Osvaldo),** nunca entre personas. Contesta “Malla”, sin
      mostrar quién. Puede escribir cualquiera con cuenta, no solo los pioneros.
- **Sin mapa 3D propio de negocios (28 dic 2026, Osvaldo).** El lugar abre Google Maps.
- **Malla funciona por zona (28 dic 2026, Osvaldo).** Fuera de Tampico, Madero y Altamira ofrece ser
      pionero. La revisión se hace en el teléfono, sin guardar coordenadas.
- **Vender no pide verificación extra (28 dic 2026).** Hay reportes, topes y suspensión. Reemplaza
      “para vender hace falta verificación adicional”.
- “Transporte” ahora se llama **Rutas Públicas**.

- **Servidor: Supabase, plan gratuito (27 dic 2026, Osvaldo).** Se entra con Google; reemplaza
      “la cuenta se verifica por teléfono” y “fase 1 sin backend”. Las cuentas de ejemplo salieron
      de la app: solo se ve gente real y @malla. Historias y grupos de la gente quedan para después.

- Arranca en Tampico, Tamaulipas.
- Sin algoritmo: cronología pura.
- La unidad es la **zona metropolitana ZMST** (Tampico + Madero + Altamira), no el municipio.
- La cuenta se verifica por teléfono; para **vender** hace falta verificación adicional.
- Sin presencia ni ubicación en vivo: se guarda la zona, no las coordenadas.
- Etiqueta de actividad pública en el perfil (muy activo → sin actividad).
- PWA offline-first; sin apps nativas en fase 1.
- **Fase 1 = Malla Rutas**, sin backend: rutas, búsqueda, guardadas y offline.
      Marketplace, mensajes y verificación se posponen hasta tener comunidad y presupuesto.
- Los datos de rutas viven en JSON versionado, un archivo por ruta, para que cualquier
      persona o IA los edite sin tocar el código.
- **No hay paradas formales en Tampico/Madero.** El transporte para en la esquina. La app
      usa puntos de referencia y calcula el punto de bajada más cercano sobre el trazado;
      no inventa paradas ni horarios.
- **Nombre confirmado:** “Malla - Rutas de la zona”. Prefijo corto en el icono: “Malla”.
- **Mapa esquemático primero.** El geográfico queda como mejora opcional; la app no
      depende de teselas ni de conexión.
- **14 rutas destacadas** para la primera verificación de campo, elegidas por cobertura
      de zona y destinos (playa, aeropuerto, centrales, UAT, Altamira).
- **Interfaz simple, tipo app móvil.** Shell claro de ~430 px, fondo papel, tinta negra,
      un acento rojo, tipografía Archivo y mapas/Esquemas a sangre. Snapmatic es la
      referencia de composición, no una plantilla que se copie.
- **El shell ya es Malla, no un landing de rutas.** Barra inferior Feed · Grupos ·
      Marketplace · Perfil y menú lateral de herramientas. En fase 1 solo Rutas está
      activa; todo lo demás se presenta como “En proceso” con una explicación, nunca
      como botón muerto. La app abre en Feed.
- **La tarifa no se muestra.** Cambia por ruta y zona; publicar un precio incompleto es
      peor que explicar que varía y pedir confirmarlo con el chofer.
- **Lo social se conserva en la demo (26 dic 2026, Osvaldo).** Feed, Grupos, Marketplace
      y Perfil siguen visibles como vista previa o “En proceso”.
- **Aquí no hay paradas (26 dic 2026, Osvaldo).** La gente sube y baja donde quiera; la app
      habla de calles, nunca de paradas, y el mapa no muestra paraderos.
- **El mapa de calles es la vista principal** y el esquema queda como respaldo sin señal.
      Reemplaza la decisión “mapa esquemático primero”.
- **Transporte y Marketplace son herramientas, no funciones sociales (26 dic 2026, Osvaldo).**
      Viven solo en el menú ☰. El ojo es explorar; la casita, grupos y gente que sigues.
      Reemplaza la barra Feed · Grupos · Marketplace · Perfil. La app se llama solo “Malla”.
- **Contenido de ejemplo permitido (26 dic 2026, Osvaldo)** para mostrar la maqueta, siempre
      marcado como “Ejemplo”. A @malla no se le inflan números.
- **Transporte es una sola pantalla (26 dic 2026, Osvaldo)**, al estilo de Rutadirecta y DiDi.
      Reemplaza las pestañas Rutas · ¿Cómo llego? · Mapa · Guardadas, el detalle de ruta y
      “¿Dónde me bajo?” por ruta. Guardar ahora es fijar con un pin.
- **Formatos de foto (26 dic 2026, Osvaldo):** 16:9, 3:4 y 1:1 en publicaciones, 9:16 en
      historias. Se recorta en las listas y se ve completa al abrir.

## Notas

Este repo es la carpeta de la sesión. El chat que lo trabaja es "REDSOCIAL" en OpenCode.
`docs/PLAN-FASE-1.md` es la hoja de ruta vigente. La app se corre desde `app/`
(`bun run dev`) y los datos se editan en `data/`. El validador se corre con
`node scripts/validate.mjs`.
