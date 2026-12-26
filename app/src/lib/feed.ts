import { hrefFor } from './router';

export type FeedPost = {
  id: string;
  image: string;
  alt: string;
  caption: string;
  place: string;
  actionLabel: string;
  actionHref: string;
};

// Publicaciones de muestra escritas por Malla. No son contenido de usuarios ni llevan
// likes o comentarios inventados. Las imágenes son vistas reales del mapa de la zona
// (OpenStreetMap), generadas con scripts/feed-images.mjs.
export const FEED_POSTS: FeedPost[] = [
  {
    id: 'rutas',
    image: '/feed/centro.webp',
    alt: 'Vista del mapa del centro de Tampico con el trazado de una ruta',
    caption: 'Las 140 rutas de la zona, ahora con calles y edificios. Búscalas por número o colonia.',
    place: 'Centro, Tampico',
    actionLabel: 'Ver rutas',
    actionHref: hrefFor({ name: 'routes' }),
  },
  {
    id: 'viaje',
    image: '/feed/zona.webp',
    alt: 'Mapa de Tampico y Ciudad Madero con las rutas destacadas en colores',
    caption: '¿Qué ruta te lleva? Marca de dónde sales y a dónde vas.',
    place: 'Tampico y Ciudad Madero',
    actionLabel: '¿Cómo llego?',
    actionHref: hrefFor({ name: 'trip' }),
  },
  {
    id: 'bajada',
    image: '/feed/playa.webp',
    alt: 'Vista del mapa hacia la playa Miramar con la ruta 7',
    caption: 'Aquí te subes y te bajas donde quieras. Toca tu destino y te decimos en qué calle pedirla.',
    place: 'Playa Miramar, Ciudad Madero',
    actionLabel: 'Probar con la ruta 7',
    actionHref: hrefFor({ name: 'dropoff', id: 'ruta-7-tampico-playa-por-boulevard' }),
  },
  {
    id: 'siguiente',
    image: '/feed/altamira.webp',
    alt: 'Vista del mapa del centro de Altamira',
    caption: 'Grupos, Marketplace y Perfil vienen después. Primero, que las rutas estén bien.',
    place: 'Altamira',
    actionLabel: 'Ver qué sigue',
    actionHref: hrefFor({ name: 'news' }),
  },
];
