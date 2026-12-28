/** person: una persona. page: negocio, colonia o proyecto. team: la página de Malla. */
export type Person = {
  id: string;
  handle: string;
  name: string;
  kind: 'team' | 'page' | 'person';
  avatar?: string | null;
  verified?: boolean;
  /** Su historia más nueva, si tiene una de las últimas 24 horas. */
  story?: string | null;
};

export const isPage = (account: Pick<Person, 'kind'>) => account.kind !== 'person';

export type Profile = Person & {
  bio: string;
  followers: number;
  following: number;
  followed: boolean;
  posts: number;
  category: string | null;
  place: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  mine: boolean;
  created_at: string;
};

export type Comment = {
  id: string;
  author_id: string;
  handle: string;
  text: string;
  can_delete: boolean;
  kind: Person['kind'];
  avatar: string | null;
  verified: boolean;
};

export type Group = {
  id: string;
  name: string;
  about: string;
  place: string | null;
  members: number;
  joined: boolean;
  mine: boolean;
  can_delete: boolean;
};

export type Post = {
  id: string;
  author: Person;
  /** null: publicación de texto; solo existen en los grupos. */
  image: string | null;
  /** Medidas de la foto original. En las listas se recorta al formato más cercano. */
  size: [width: number, height: number];
  alt: string;
  caption: string;
  /** Opcional: no todas las publicaciones dicen dónde fue. */
  place: string | null;
  point: Point | null;
  group: { id: string; name: string } | null;
  mine: boolean;
  canDelete: boolean;
  likes: number;
  liked: boolean;
  comments: number;
  link: { label: string; href: string } | null;
  createdAt: string;
};

export type Point = { lat: number; lng: number };

// Formatos de las publicaciones. Las historias siempre son 9:16.
const FORMATS = [16 / 9, 1, 3 / 4];

/** Formato que menos recorta la foto. */
export function feedRatio([width, height]: Post['size']): number {
  const cut = (format: number) => Math.abs(Math.log(width / height / format));
  return FORMATS.reduce((best, format) => (cut(format) < cut(best) ? format : best));
}

/** La cuenta oficial. Sus historias vienen incluidas en la app. */
export const MALLA: Person = {
  id: '00000000-0000-4000-8000-000000000001',
  handle: 'malla',
  name: 'Malla',
  kind: 'team',
  verified: true,
};

export type Story = { id: string; image: string; alt: string; text: string; can_delete?: boolean };

export const STORIES: Record<string, Story[]> = {
  [MALLA.handle]: [
    {
      id: 'malla-1',
      image: '/feed/historia-centro.webp',
      alt: 'Vista nocturna del mapa del centro de Tampico',
      text: 'Malla se está armando aquí, en la zona.',
    },
    {
      id: 'malla-2',
      image: '/feed/historia-playa.webp',
      alt: 'Vista al atardecer del mapa de la playa Miramar',
      text: 'Tampico, Madero y Altamira en un solo lugar.',
    },
  ],
};

/** Con qué clave se recuerda que ya se vio; null si no tiene historia. */
export const storyKey = (account: Pick<Person, 'handle' | 'story'>): string | null =>
  account.story ?? (STORIES[account.handle] ? account.handle : null);

export const STORY_MAX = 120;
export const CAPTION_MAX = 500;
export const COMMENT_MAX = 280;
export const PLACE_MAX = 80;
export const NAME_MAX = 40;
export const BIO_MAX = 160;
export const HANDLE_PATTERN = '[a-z0-9_.]{3,20}';
/** La base también los rechaza: evita que alguien se haga pasar por Malla. */
export const RESERVED_HANDLE = /malla|admin|soporte|oficial|moderador/;
