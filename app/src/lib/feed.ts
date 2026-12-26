import type { FeedArtVariant } from '../components/FeedArt';
import { hrefFor } from './router';

export type FeedPost = {
  id: string;
  variant: FeedArtVariant;
  date: string;
  caption: string;
  actionLabel: string;
  actionHref: string;
};

// Publicaciones de muestra escritas por el equipo de Malla. No son contenido
// de usuarios ni tienen métricas inventadas: anuncian lo que ya funciona en la
// app y llevan directo a la herramienta.
export const FEED_POSTS: FeedPost[] = [
  {
    id: 'rutas',
    variant: 'rutas',
    date: '12 dic',
    caption:
      'Las 140 rutas de la zona ya están aquí. Búscalas por número, colonia o destino, y guárdalas para consultarlas cuando quieras.',
    actionLabel: 'Abrir Rutas de la zona',
    actionHref: hrefFor({ name: 'routes' }),
  },
  {
    id: 'bajada',
    variant: 'bajada',
    date: '10 dic',
    caption:
      'Elige tu destino y la app marca el punto más cercano sobre el trazado real. Sin adivinar dónde bajarte.',
    actionLabel: 'Probar con una ruta',
    actionHref: hrefFor({ name: 'routes' }),
  },
  {
    id: 'offline',
    variant: 'offline',
    date: '8 dic',
    caption:
      'Tus rutas y guardadas se quedan en el teléfono. Abre la app sin datos y sigue funcionando.',
    actionLabel: 'Ver guardadas',
    actionHref: hrefFor({ name: 'saved' }),
  },
  {
    id: 'siguiente',
    variant: 'siguiente',
    date: '5 dic',
    caption:
      'Feed, Grupos, Marketplace y Perfil vienen después. Primero las rutas tienen que estar bien.',
    actionLabel: 'Ver qué sigue',
    actionHref: hrefFor({ name: 'news' }),
  },
];
