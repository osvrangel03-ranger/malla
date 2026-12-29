# Datos de rutas — Zona Metropolitana del Sur de Tamaulipas

Este directorio es la fuente de verdad de las rutas de Malla. Está pensado para que
cualquier persona o IA pueda leerlo, corregirlo y ampliarlo sin tocar el código de la app.

- **Zona:** Tampico + Ciudad Madero + Altamira (`zona-metropolitana-sur-tamaulipas`)
- **Fuente inicial:** [Rutadirecta](https://rutadirecta.com/city/tampico.tamaulipas)
- **Fecha de extracción:** 2026-12-14
- **Rutas:** 140
- **Geometría:** 13,019 puntos
- **Puntos de referencia:** 0 (la fuente no los publica para Tampico)

> Importante: esto es un punto de partida, no la verdad final. Cada ruta debe verificarse
> con el operador o con alguien que la use a diario. Mientras no esté verificada, la app
> debe mostrar la fecha y el aviso de "datos en revisión".

## Lo primero: en Tampico no hay paradas formales

En Tampico y Ciudad Madero el microbús o la combi se detiene en la esquina que le pides.
No hay paradas señalizadas con nombre ni horario. Por eso el campo `stops` **no significa
"parada oficial"**: significa **punto de referencia para subir o bajar** (una esquina, un
negocio, una base). Cada punto lleva `kind` para distinguirlo:

- `corner`: esquina o cruce de calles.
- `landmark`: negocio, escuela, plaza o lugar conocido.
- `formal`: parada señalizada, solo si de verdad existe.
- `terminal`: base o extremo de la ruta.

La app no debe inventar paradas. Para decirte dónde bajarte, calcula el punto del trazado
más cercano a tu destino y lo nombra con la referencia más próxima. Si no hay referencia
levantada, dice "bájate sobre [calle]" o "punto aproximado", nunca una parada falsa.

## Si eres una IA, lee esto primero

1. **No inventes referencias, horarios ni tarifas.** Si no hay dato, deja `null` o `[]`.
2. **No reordenes `path` ni `stops`.** El orden es el recorrido real.
3. **Un archivo por ruta.** No metas varias rutas en un archivo.
4. **No cambies `id`.** Es el nombre del archivo y la referencia del índice.
5. **Actualiza `updatedAt`** de la ruta que toques, en formato `YYYY-MM-DD`.
6. **Marca la verificación** cuando confirmes un dato con una fuente humana.
7. **No copies mapas, logos ni textos de Rutadirecta.** Los hechos se usan como
   referencia; la app es independiente y no oficial.

## Estructura

```
data/
├── README.md                  este archivo
├── RUTAS.md                   catálogo legible, generado desde el índice
├── schema/
│   ├── route.schema.json      esquema de una ruta
│   └── index.schema.json      esquema del índice
└── zona-metropolitana-sur-tamaulipas/
    ├── index.json             lista las 140 rutas y los datos de la zona
    └── rutas/
        ├── ruta-1-mirador-aviacion-por-boulevard.json
        ├── ruta-2-tampico-bosque-central-de-abastos-casa-blanca.json
        └── ...
```

### `index.json`

Es el archivo que la app carga primero. Contiene:

- `zone`: id, nombre, ciudades y centro `[lat, lng]`.
- `source`: de dónde salieron los datos y cuándo.
- `stats`: conteos rápidos (rutas, con referencias, con horario, con tarifa).
- `routes`: una entrada por ruta con los datos que la lista necesita para pintarse sin
  abrir cada archivo.

La app debe cargar `index.json`, pintar la lista y luego pedir solo el archivo de la ruta
que el usuario abra. Así el arranque es rápido y el offline se puede cachear por partes.

### `rutas/<id>.json`

Cada archivo es autocontenido: nombre, tipo, color, trazado, puntos de referencia, fuente
y estado de verificación. Se puede editar sin abrir los demás.

## Campos de una ruta

| Campo | Tipo | Qué es |
|---|---|---|
| `id` | string | Identificador estable y nombre del archivo. No cambiar. |
| `sourceId` | string | ID original de Rutadirecta. No cambiar. |
| `shortName` | string | Número o nombre corto: `"1"`, `"88A"`, `"Fracc."`. |
| `longName` | string | Recorrido en palabras: `"Mirador - Aviación por Boulevard"`. |
| `sourceSlug` | string | Slug original de la fuente, para volver a ella. |
| `type` | string | `bus`, `gondola`, `cable-tram`, `metro` u `other`. |
| `color` | string \| null | Color de la línea en hexadecimal (`"#0EA5A3"`) o `null`. |
| `operator` | string \| null | Empresa o concesionario, si se conoce. |
| `fare` | number \| null | Tarifa en pesos. Número, no texto: `12`, `12.5`. |
| `schedule` | string \| null | Horario en texto: `"Lun-Sáb 5:00-22:00"`. |
| `frequency` | string \| null | Frecuencia: `"cada 10-15 min"`. |
| `zone` | string | `"zona-metropolitana-sur-tamaulipas"`. |
| `direction` | string | `outbound`, `inbound`, `loop` o `unknown`. |
| `path` | array | Pares `[lat, lng]` en orden. WGS84, 5 decimales. |
| `bounds` | array \| null | `[latMin, lngMin, latMax, lngMax]` para el mapa. |
| `lengthMeters` | number | Largo aproximado del trazado en metros. |
| `stops` | array | Puntos de referencia para subir o bajar, en orden. Puede estar vacío. |
| `boardingNotes` | string \| null | Cómo se aborda en la práctica: `"para en cualquier esquina del boulevard"`. |
| `trips` | array | Viajes por sentido, si la fuente los trae. |
| `dataQuality` | object | Qué datos vienen de la fuente y cuáles faltan. |
| `source` | object | Nombre, URL y fecha de extracción. |
| `verification` | object | Estado, fecha, quién verificó y notas. |
| `notes` | string | Contexto libre para humanos o IA. |
| `updatedAt` | string | Última edición del archivo, `YYYY-MM-DD`. |

### Ejemplo mínimo de un punto de referencia

```json
{
  "name": "Av. Hidalgo y Calle 13",
  "kind": "corner",
  "lat": 22.21693,
  "lng": -97.85871
}
```

`kind` es opcional, pero se recomienda ponerlo. Si falta, la app lo trata como `corner`.

### Ejemplo de una ruta con referencias

```json
{
  "id": "ruta-1-mirador-aviacion-por-boulevard",
  "shortName": "1",
  "longName": "Mirador - Aviación por Boulevard",
  "stops": [
    { "name": "Mirador", "kind": "terminal", "lat": 22.21563, "lng": -97.85418 },
    { "name": "Av. Hidalgo y Calle 13", "kind": "corner", "lat": 22.21693, "lng": -97.85871 }
  ],
  "boardingNotes": "No hay parada señalizada: se para en cualquier esquina sobre el boulevard.",
  "fare": 12,
  "frequency": "cada 10-15 min",
  "verification": {
    "status": "partial",
    "date": "2026-12-20",
    "by": "Osvaldo",
    "notes": "Referencias confirmadas con un chofer; falta horario."
  }
}
```

> Las coordenadas de los ejemplos son ilustrativas. No las uses como dato real sin
> verificarlas en campo.

## Cómo editar una ruta

1. Abre `rutas/<id>.json`.
2. Cambia solo el campo que sabes. Si no sabes, no lo toques.
3. Si agregas puntos de referencia, respeta el orden del recorrido y pon `kind`.
4. Cambia `updatedAt` a la fecha de hoy.
5. Si verificaste con una persona, actualiza `verification`:
   - `status`: `partial` o `verified`.
   - `date`: hoy.
   - `by`: quién lo confirmó.
   - `notes`: qué falta o qué cambió.
6. Actualiza `dataQuality` si llenaste referencias, horario o tarifa:
   - `curated` para lo que hayas verificado a mano.
   - `missing` para lo que sigue faltando.
7. Corre `node scripts/validate.mjs` desde la raíz del repo.

## Cómo actualizar desde Rutadirecta

```bash
node scripts/fetch-rutadirecta.mjs
```

El script consulta la API pública que usa el sitio, decodifica el trazado y reescribe
`index.json` y los archivos de ruta. **No borra tu trabajo manual**: conserva `stops`,
`boardingNotes`, `trips`, `color`, `operator`, `fare`, `schedule`, `frequency`, `notes` y
`verification` si ya tenían valor. Lo que sí actualiza es la geometría, los nombres y los
datos de fuente.

Si cambias el `id` de una ruta, el script no encontrará el archivo anterior y creará uno
nuevo. No cambies `id` a la ligera.

## Estados de verificación

| Estado | Significado |
|---|---|
| `unverified` | Salió de la fuente y nadie lo ha confirmado. |
| `partial` | Algunos datos confirmados (por ejemplo, referencias) y otros faltan. |
| `verified` | Recorrido, referencias y tarifa confirmados con el operador o usuarios. |
| `outdated` | Se sabe que cambió y hay que volver a levantarlo. |

La app debe mostrar el estado y la fecha. Un dato `unverified` no se presenta como oficial.

## Lo que falta

La fuente solo publica la geometría. No trae:

- Puntos de referencia (esquinas, negocios, bases).
- `boardingNotes`.
- Horarios.
- Frecuencia.
- Tarifa.
- Operador.

Por eso las 140 rutas están con `stops: []`, `boardingNotes: null` y
`dataQuality.stops: "missing"`. El siguiente trabajo es elegir 10–15 rutas principales y
levantar sus referencias a mano, verificando con choferes o usuarios. No hay que llenar
las 140 antes de lanzar.

### Cómo se calcula dónde bajarse

No se necesitan paradas para que la app sea útil. Con el trazado:

1. La persona escribe o toca su destino.
2. La app busca el punto del `path` más cercano a ese destino.
3. Muestra "bájate en [referencia más cercana]" o, si no hay, "bájate sobre [calle], a la
   altura de [destino]".
4. Si el destino está lejos del trazado, avisa que esa ruta no pasa cerca y sugiere otra.

Ese cálculo es local, sin backend, y funciona offline. Lo que mejora con datos manuales
es el nombre de la referencia, no la geometría.

## Fuente y aviso legal

- Los datos se extraen de [Rutadirecta](https://rutadirecta.com/city/tampico.tamaulipas),
  un directorio de terceros.
- Malla no es una app oficial del transporte público ni de ningún ayuntamiento.
- La app debe acreditar la fuente en "Acerca de" y mostrar un aviso de que los datos
  pueden cambiar.
- No se copian logos, mapas ni textos de Rutadirecta.
- Las tarifas y horarios deben verificarse antes de mostrarse como definitivos.

## Comandos

```bash
# Traer o actualizar desde la fuente (requiere internet)
node scripts/fetch-rutadirecta.mjs

# Regenerar el catálogo legible data/RUTAS.md
node scripts/build-catalog.mjs

# Validar que los archivos tengan la estructura correcta
node scripts/validate.mjs
```

## Cambios de recorrido publicados en prensa

- `notice` (`text`, `date`, `url`) lleva lo que se sabe del cambio y la nota que lo dice. La app lo
  muestra en la ruta. Va igual en el archivo de la ruta y en `index.json`.
- El trazo solo se corrige si la nota nombra las calles. Entonces `dataQuality.geometry` pasa a
  `curated` y `verification.status` a `partial` hasta confirmarlo en la calle. Si solo hay puntos
  sueltos, se deja el trazo y se pone el aviso.

## Reglas de formato

- UTF-8 sin BOM.
- JSON con 2 espacios de indentación.
- `path` y `stops` en orden de recorrido; no ordenar alfabéticamente.
- Cada punto de `stops` nuevo debe llevar `kind`; no marcar `formal` si no hay una parada
  señalizada de verdad.
- Coordenadas en WGS84 con 5 decimales.
- Fechas en `YYYY-MM-DD`.
- `null` para dato desconocido; `[]` para lista vacía. No usar `""` ni `"N/A"`.
- Un archivo por ruta.
