# Selección de rutas — primera versión

> Generado por `node scripts/apply-selection.mjs` desde
> `data/zona-metropolitana-sur-tamaulipas/seleccion.json`. No editar a mano.
>
> La selección es editorial, no una verificación. Ninguna ruta está confirmada en campo
> todavía. Sirve para decidir dónde empezar a levantar referencias de bajada.

## Criterio

Selección editorial de la primera versión de Malla Rutas. No significa que las rutas estén verificadas: solo que son las primeras que vamos a documentar y probar en campo. Criterio: cubrir Tampico, Madero y Altamira; conectar los destinos que la gente usa a diario (playa, aeropuerto, centrales, universidad) y incluir rutas locales cortas.

## Rutas elegidas

| # | Ruta | Recorrido | km | Refs. | Por qué |
|---:|---|---|---:|---:|---|
| 1 | **1** | Mirador - Aviación por Boulevard | 36.6 | — | Eje del boulevard y zona Mirador/Aviación; conecta el norte de Tampico. |
| 2 | **2** | Tampico - Bosque Central de Abastos - Casa Blanca | 37.2 | — | Cruza Tampico hacia la Central de Abastos y Casa Blanca; compras y trabajo. |
| 3 | **3** | Madero - Revolución Verde - Central de Abastos | 30.0 | — | Une Madero con la Central de Abastos; una de las conexiones más usadas del sur. |
| 4 | **7** | Tampico - Playa por Boulevard | 33.2 | — | Tampico a la playa por el boulevard; ruta turística y de fin de semana. |
| 5 | **15** | Madero - UAT - Niños Héroes | 28.1 | — | Conecta Madero con la UAT y Niños Héroes; demanda estudiantil. |
| 6 | **22** | Tampico - Borreguera por boulevard Zona Conurbada Tampico - Madero - Altamira | 30.8 | — | Recorre la zona conurbada Tampico–Madero por el boulevard. |
| 7 | **37** | Escolleras - Madero | 34.3 | — | Llega a las Escolleras y la zona de playa de Madero; corredor costero. |
| 8 | **53** | Altamira | 54.2 | — | Entra a Altamira y cubre su mancha urbana; referencia del municipio. |
| 9 | **67** | Central Camionera - Madero | 7.5 | — | Tramo corto entre la Central Camionera y Madero; llegadas y salidas. |
| 10 | **92** | Tampico - Altamira | 49.2 | — | Conexión directa Tampico–Altamira; la ruta más clara para cruzar la zona. |
| 11 | **100** | Infonavit - Altamira - Tampico por Av. Hidalgo y Ayuntamiento | 59.8 | — | Eje Av. Hidalgo/Ayuntamiento desde Infonavit y Altamira hasta Tampico. |
| 12 | **101** | Nuevo Madero - Tampico por Av. Hidalgo y Ayuntamiento | 45.8 | — | Nuevo Madero–Tampico por Hidalgo/Ayuntamiento; corredor denso. |
| 13 | **118** | Frac. Haciendas - Soriana - Aeropuerto | 23.6 | — | Conecta Haciendas y Soriana con el aeropuerto; puerta de entrada a la zona. |
| 14 | **88A** | Altamira - Batería 7 - Los Presidentes | 14.3 | — | Ruta local de Altamira (Batería 7–Los Presidentes); colonias del norte. |

## Qué sigue

1. Recorrer estas rutas y marcar referencias reales (esquinas, negocios, bases).
2. Confirmar tarifa, frecuencia y horario con choferes o usuarios.
3. Actualizar el estado de verificación de cada archivo.
4. Si una ruta no resulta útil, cambiarla en `seleccion.json` y volver a correr el script.

## Cómo cambiar la selección

1. Edita `data/zona-metropolitana-sur-tamaulipas/seleccion.json`.
2. Corre `node scripts/apply-selection.mjs`.
3. Corre `node scripts/build-catalog.mjs` si quieres actualizar el catálogo.
