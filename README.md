# Malla

> La red social de tu ciudad. Local, con identidad real y sin algoritmo.

**Malla** —una red donde cada persona sostiene a las demás— es una red social pensada como
**herramienta, no como escaparate**. La ciudad es la unidad. No hay publicidad, no hay algoritmo que decida qué
importa, y no hay fantasmas: tu perfil dice de dónde eres.

El objetivo es recuperar el sentido original de estas plataformas: **conocer gente y
resolver cosas cercanas** —vender, comprar, enterarte de lo que pasa en tu colonia—
en vez de entrar a compararte con los demás.

## El problema

Las redes sociales dejaron de ser un medio de comunicación para volverse:

- Un concurso de comparación.
- Un sistema de discursos fabricados donde no distingues opinión real de contenido
  automatizado.
- Terreno de anonimato abusivo: perfiles fantasma, estafas y granjas de contenido.
- Un orden impuesto por un algoritmo que no sabe quién eres ni dónde vives.
- Un mercado poco confiable (marketplace lleno de estafas).

La causa no es solo de las empresas: **nos venden lo que elegimos comprar.** La respuesta
no es prohibir el algoritmo, sino **ofrecer algo mejor que el caos.**

## Principios

1. **Ciudad primero.** El contenido de tu ciudad es el corazón.
2. **Cronología, no algoritmo.** Nada está por encima de otra cosa por pago o engagement.
3. **Identidad real.** Verificación por teléfono + ciudad. Sin fantasmas.
4. **Cero publicidad.** Ningún anuncio, ningún contenido patrocinado disfrazado.
5. **Publicaciones personales.** Hechas por personas, no granjas automatizadas.
6. **Es una herramienta.** Si no sirve para resolver algo concreto, no es prioridad.
7. **Código abierto.** La transparencia es parte del producto.

## Estado del proyecto

**Fase 1 — Malla Rutas.** La PWA ya existe en [`app/`](app/): navegador de las 140
rutas de Tampico, Ciudad Madero y Altamira, con búsqueda, detalle, mapa de calles, “¿Cómo llego?”,
guardadas y “¿Dónde me bajo?”. No tiene backend ni cuentas.

La interfaz ya viste el **shell completo de Malla**: barra inferior Feed · Grupos · Rutas ·
Marketplace · Perfil y menú lateral de herramientas. Solo Rutas está activa; lo demás
se muestra como “En proceso” con una explicación, sin botones muertos. El Feed abre
con publicaciones de muestra de Malla —arte propio y enlaces reales— sin métricas
inventadas.

Sigue siendo un **prototipo con datos en revisión**: la fuente solo publica geometría,
así que el sentido, la frecuencia y los horarios faltan por confirmar en 14 rutas
prioritarias. La tarifa se deja fuera hasta tener un dato confiable, porque cambia según
la ruta y la zona.

El arranque es **Tampico, Tamaulipas, México**, creciendo barrio por barrio.

### Probar el prototipo

```bash
cd app
bun install
bun run dev
```

Instrucciones completas en [`app/README.md`](app/README.md). Los datos se editan en
[`data/`](data/README.md) y se validan con `node scripts/validate.mjs`.

## Hoja de ruta

| Fase | Objetivo | Estado |
|---|---|---|
| 0 | Visión, alcance y decisiones abiertas | Hecho |
| 1 | **Malla Rutas**: 140 rutas, búsqueda, detalle, mapa, guardadas, offline, “¿dónde me bajo?” y referencias de 10–15 líneas | Prototipo funcional |
| 2 | Marketplace, mensajes 1:1, verificación por teléfono y reputación de vendedores | Futuro, con comunidad y financiamiento |
| 3 | Otras zonas, temas, apps nativas, federación multi-ciudad | Exploratorio |

Detalle completo en [`docs/VISION-Y-ALCANCE.md`](docs/VISION-Y-ALCANCE.md).

## Qué **no** es esto (todavía)

- No es una app oficial de transporte ni de ningún ayuntamiento.
- No es una app lista para publicar: los datos de rutas están en revisión.
- No pretende reemplazar a WhatsApp ni competir contra su efecto de red global.
- No usa mallas Bluetooth como base (es una idea exploratoria de largo plazo).

## Contribuir

Toda ayuda es bienvenida: ideas, diseño, traducción, código, o difusión local.
Lee [`CONTRIBUTING.md`](CONTRIBUTING.md) para empezar.

## Apoyar el proyecto

Este proyecto **no tiene publicidad ni monetización**. Se sostiene con apoyo de la
comunidad. Si crees que vale la pena, puedes apoyarlo (ver el botón **Sponsor** en GitHub
o [`.github/FUNDING.yml`](.github/FUNDING.yml)).

Cada aporte se destina a costos reales: hosting, almacenamiento de fotos y el tiempo de
moderación.

## Licencia

[GNU AGPL-3.0](LICENSE). Software libre: puedes usarlo, estudiarlo y modificarlo, y si lo
ofreces como servicio, debes compartir tus cambios con la comunidad.
