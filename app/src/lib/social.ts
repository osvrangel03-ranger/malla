import { hrefFor } from './router';

// Todo lo social es una maqueta: no hay servidor ni cuentas. Las cuentas que terminan en
// ".ejemplo" no son personas; se marcan como "Ejemplo" y sus fotos son marcos grises.
// Malla sí es una cuenta real del proyecto: sus números empiezan en cero, sin inflarlos.

export type Account = {
  id: string;
  handle: string;
  name: string;
  bio: string;
  kind: 'team' | 'person' | 'group' | 'me';
  followers: number;
  following: number;
};

export type Comment = { id: string; accountId: string; text: string };

export type Post = {
  id: string;
  accountId: string;
  /** Sin imagen se dibuja un marco gris de muestra. */
  image?: string;
  /** Medidas de la foto original. En las listas se recorta al formato más cercano. */
  size: [width: number, height: number];
  alt: string;
  caption: string;
  /** Opcional: no todas las publicaciones dicen dónde fue. */
  place?: string;
  likes: number;
  comments: Comment[];
  link?: { label: string; href: string };
};

// Formatos de las publicaciones. Las historias siempre son 9:16.
const FORMATS = [16 / 9, 1, 3 / 4];

/** Formato que menos recorta la foto. */
export function feedRatio([width, height]: Post['size']): number {
  const cut = (format: number) => Math.abs(Math.log(width / height / format));
  return FORMATS.reduce((best, format) => (cut(format) < cut(best) ? format : best));
}

export type Story = { id: string; image: string; alt: string; text: string };

export const ME = 'yo';

export const ACCOUNTS: Account[] = [
  {
    id: ME,
    handle: 'tu_usuario',
    name: 'Tu nombre',
    bio: 'Tu ciudad y lo que quieras contar de ti. Así se verá tu perfil cuando existan las cuentas.',
    kind: 'me',
    followers: 0,
    following: 0,
  },
  {
    id: 'malla',
    handle: 'malla',
    name: 'Malla',
    bio: 'Lo que pasa cerca de ti en Tampico, Ciudad Madero y Altamira. Hecha aquí, para la gente de aquí.',
    kind: 'team',
    followers: 0,
    following: 0,
  },
  {
    id: 'vecinos',
    handle: 'vecinos.ejemplo',
    name: 'Vecinos',
    bio: 'Grupo de ejemplo. Avisos, favores y juntas de la cuadra.',
    kind: 'group',
    followers: 48,
    following: 0,
  },
  {
    id: 'futbol',
    handle: 'futbol.ejemplo',
    name: 'Fut martes',
    bio: 'Grupo de ejemplo. Quién va, a qué hora y quién lleva el balón.',
    kind: 'group',
    followers: 16,
    following: 0,
  },
  {
    id: 'ana',
    handle: 'ana.ejemplo',
    name: 'Ana',
    bio: 'Perfil de ejemplo. Ciudad Madero.',
    kind: 'person',
    followers: 132,
    following: 118,
  },
  {
    id: 'beto',
    handle: 'beto.ejemplo',
    name: 'Beto',
    bio: 'Perfil de ejemplo. Tampico.',
    kind: 'person',
    followers: 87,
    following: 140,
  },
  {
    id: 'tacos',
    handle: 'tacos.ejemplo',
    name: 'Tacos de la esquina',
    bio: 'Perfil de ejemplo. Un negocio de barrio.',
    kind: 'person',
    followers: 324,
    following: 41,
  },
  {
    id: 'fotos',
    handle: 'fotos.ejemplo',
    name: 'Fotos del puerto',
    bio: 'Perfil de ejemplo. Fotos de la zona.',
    kind: 'person',
    followers: 510,
    following: 96,
  },
];

export const POSTS: Post[] = [
  {
    id: 'rutas',
    accountId: 'malla',
    image: '/feed/centro.webp',
    size: [900, 1200],
    alt: 'Vista del mapa del centro de Tampico con el trazado de una ruta',
    caption: 'Las 140 rutas de la zona, ahora con calles y edificios.',
    place: 'Centro, Tampico',
    likes: 0,
    comments: [],
    link: { label: 'Ver el mapa de rutas', href: hrefFor({ name: 'routes' }) },
  },
  {
    id: 'tacos-1',
    accountId: 'tacos',
    size: [1600, 900],
    alt: 'Marco gris donde irá una foto',
    caption: 'Aquí iría la foto de un negocio cerca de ti, aunque todavía no lo sigas.',
    place: 'Tampico',
    likes: 24,
    comments: [
      { id: 'tacos-1-a', accountId: 'fotos', text: 'Un comentario de ejemplo.' },
      { id: 'tacos-1-b', accountId: 'ana', text: '¿A qué hora abren?' },
      { id: 'tacos-1-c', accountId: 'beto', text: 'Ya me dio hambre 🌮🌮' },
      { id: 'tacos-1-d', accountId: 'vecinos', text: 'Aquí a la vuelta, siempre está lleno los domingos.' },
    ],
  },
  {
    id: 'viaje',
    accountId: 'malla',
    image: '/feed/zona.webp',
    size: [860, 860],
    alt: 'Mapa de Tampico y Ciudad Madero con las rutas destacadas en colores',
    caption: '¿Qué ruta te lleva? Dinos de dónde sales y a dónde vas.',
    likes: 0,
    comments: [],
    link: { label: 'Buscar mi ruta', href: hrefFor({ name: 'routes' }) },
  },
  {
    id: 'bajada',
    accountId: 'malla',
    image: '/feed/playa.webp',
    size: [1280, 640],
    alt: 'Vista del mapa hacia la playa Miramar con la ruta 7',
    caption: 'Aquí te subes y te bajas donde quieras. La 7 te lleva a la playa.',
    place: 'Playa Miramar, Ciudad Madero',
    likes: 0,
    comments: [],
    link: {
      label: 'Ver la ruta 7',
      href: hrefFor({ name: 'routes', id: 'ruta-7-tampico-playa-por-boulevard' }),
    },
  },
  {
    id: 'fotos-1',
    accountId: 'fotos',
    size: [900, 1200],
    alt: 'Marco gris donde irá una foto',
    caption: 'Aquí iría la foto de alguien que no conoces, tomada en tu ciudad.',
    likes: 61,
    comments: [
      { id: 'fotos-1-a', accountId: 'beto', text: 'Un comentario de ejemplo.' },
      { id: 'fotos-1-b', accountId: 'tacos', text: '❤️❤️' },
    ],
  },
  {
    id: 'siguiente',
    accountId: 'malla',
    image: '/feed/altamira.webp',
    size: [800, 1200],
    alt: 'Vista del mapa del centro de Altamira',
    caption: 'Esto apenas empieza. ¿Qué te gustaría encontrar en Malla?',
    place: 'Altamira',
    likes: 0,
    comments: [],
    link: { label: 'Ver ideas y próximas actualizaciones', href: hrefFor({ name: 'news' }) },
  },
  {
    id: 'vecinos-1',
    accountId: 'vecinos',
    size: [1600, 900],
    alt: 'Marco gris donde irá una foto',
    caption: 'Aquí iría un aviso de tu colonia, solo para quienes están en el grupo.',
    likes: 9,
    comments: [{ id: 'vecinos-1-a', accountId: 'ana', text: 'Enterada, gracias.' }],
  },
  {
    id: 'ana-1',
    accountId: 'ana',
    size: [900, 1200],
    alt: 'Marco gris donde irá una foto',
    caption: 'Aquí iría la foto de una amiga a la que sigues.',
    place: 'Ciudad Madero',
    likes: 18,
    comments: [],
  },
  {
    id: 'futbol-1',
    accountId: 'futbol',
    size: [1600, 900],
    alt: 'Marco gris donde irá una foto',
    caption: 'Aquí iría la foto del partido. ¿Quién se apunta?',
    place: 'Altamira',
    likes: 7,
    comments: [{ id: 'futbol-1-a', accountId: 'beto', text: 'Yo voy.' }],
  },
  {
    id: 'beto-1',
    accountId: 'beto',
    size: [1000, 1000],
    alt: 'Marco gris donde irá una foto',
    caption: 'Aquí iría lo que publicó alguien que conoces.',
    likes: 12,
    comments: [],
  },
];

/** Explorar: Malla y gente que no sigues de entrada. */
const EXPLORE = ['rutas', 'tacos-1', 'viaje', 'bajada', 'fotos-1', 'siguiente'];
export const EXPLORE_POSTS = POSTS.filter((post) => EXPLORE.includes(post.id));

export const DEFAULT_FOLLOWS = ['vecinos', 'futbol', 'ana', 'beto'];

export const STORIES: Record<string, Story[]> = {
  malla: [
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

const accountsById = new Map(ACCOUNTS.map((account) => [account.id, account]));

export function findAccount(id: string): Account | null {
  return accountsById.get(id) ?? null;
}

export function accountOf(id: string): Account {
  const account = accountsById.get(id);
  if (!account) throw new Error(`Cuenta desconocida: ${id}`);
  return account;
}

export function findPost(id: string): Post | null {
  return POSTS.find((post) => post.id === id) ?? null;
}

export function isSample(account: Account): boolean {
  return account.kind === 'person' || account.kind === 'group';
}
