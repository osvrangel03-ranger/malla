import { flash } from '../components/Flash';
import { server } from './supabase';
import type { Photo } from './photo';
import { expand } from './search';
import type { Comment, Group, Person, Point, Post, Profile, Story } from './social';

type Result<T> = { data: T | null; error: { message: string } | null };

/** Convierte la respuesta de Supabase en datos o en un error normal. */
async function ask<T>(request: PromiseLike<Result<unknown>>): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data as T;
}

type FeedRow = Omit<
  Post,
  'author' | 'size' | 'link' | 'createdAt' | 'point' | 'group' | 'canDelete'
> & {
  author_id: string;
  handle: string;
  name: string;
  kind: Person['kind'];
  avatar: string | null;
  verified: boolean;
  lat: number | null;
  lng: number | null;
  group_id: string | null;
  group_name: string | null;
  can_delete: boolean;
  width: number | null;
  height: number | null;
  link_label: string | null;
  link_href: string | null;
  created_at: string;
};

const toPost = (row: FeedRow): Post => ({
  id: row.id,
  author: {
    id: row.author_id,
    handle: row.handle,
    name: row.name,
    kind: row.kind,
    avatar: row.avatar,
    verified: row.verified,
  },
  image: row.image,
  size: [row.width ?? 1, row.height ?? 1],
  alt: row.alt,
  caption: row.caption,
  place: row.place,
  point: row.lat !== null && row.lng !== null ? { lat: row.lat, lng: row.lng } : null,
  group: row.group_id ? { id: row.group_id, name: row.group_name ?? '' } : null,
  mine: row.mine,
  canDelete: row.can_delete,
  likes: row.likes,
  liked: row.liked,
  comments: row.comments,
  link: row.link_label && row.link_href ? { label: row.link_label, href: row.link_href } : null,
  createdAt: row.created_at,
});

export type FeedQuery = {
  only_following?: boolean;
  by_author?: string;
  only_post?: string;
  before?: string;
  in_group?: string;
};
/** `explore` no es una lista por fecha: se pide a partir de cuántas ya se vieron. */
export type ListQuery = FeedQuery | 'explore';

export const PAGE_SIZE = 12;

export async function getPosts(query: FeedQuery): Promise<Post[]> {
  const rows = await ask<FeedRow[]>(server().rpc('feed', { ...query, max_rows: PAGE_SIZE }));
  return rows.map(toPost);
}

export async function getExplore(skip: number): Promise<Post[]> {
  const rows = await ask<FeedRow[]>(server().rpc('explore', { skip, max_rows: PAGE_SIZE }));
  return rows.map(toPost);
}

// ---------- Buscar: el texto ya viene de expand() ----------

export type FoundPerson = Person & {
  category: string | null;
  place: string | null;
  followers: number;
};
export const searchPeople = (search: string) =>
  ask<FoundPerson[]>(server().rpc('search_people', { search, max_rows: 20 }));
export async function searchPosts(search: string): Promise<Post[]> {
  const rows = await ask<FeedRow[]>(server().rpc('search_posts', { search, max_rows: 20 }));
  return rows.map(toPost);
}

export type Me = Person & {
  bio: string;
  is_moderator: boolean;
  is_banned: boolean;
  /** Respuestas de Malla sin leer. */
  unread: number;
  /** Solo para moderación: mensajes y reportes por atender. */
  pending: number;
  /** Seguidores, comentarios y me gusta sin ver. */
  notices: number;
};

export const getMe = async () => (await ask<Me[]>(server().rpc('me')))[0] ?? null;
export const getFollows = () => ask<Person[]>(server().rpc('my_follows'));
export const getProfile = async (handle: string) =>
  (await ask<Profile[]>(server().rpc('profile_page', { of_handle: handle })))[0] ?? null;

/** Se comenta en una publicación o en un artículo del Marketplace. */
export type CommentTarget = { post_id: string } | { listing_id: string };
export const getComments = (target: CommentTarget) =>
  ask<Comment[]>(
    server().rpc(
      'post_comments',
      'post_id' in target ? { of_post: target.post_id } : { of_listing: target.listing_id },
    ),
  );

export type ProfileDraft = {
  handle: string;
  name: string;
  bio: string;
  avatar?: string | null;
  // Solo páginas.
  category?: string | null;
  place?: string | null;
  lat?: number | null;
  lng?: number | null;
  phone?: string | null;
};
export const createProfile = (draft: ProfileDraft) => ask(server().from('profiles').insert(draft));
/** El @ se elige al crear la cuenta y ya no se manda. */
export const updateProfile = (id: string, draft: Omit<ProfileDraft, 'handle'>) =>
  ask(server().from('profiles').update(draft).eq('id', id));

// Las reglas de la base limitan cada borrado a lo propio: no hace falta mandar quién soy.
export const setLike = (postId: string, on: boolean) =>
  ask(
    on
      ? server().from('likes').insert({ post_id: postId })
      : server().from('likes').delete().eq('post_id', postId),
  );
export const setFollow = (accountId: string, on: boolean) =>
  ask(
    on
      ? server().from('follows').insert({ followed_id: accountId })
      : server().from('follows').delete().eq('followed_id', accountId),
  );

export const sendComment = (target: CommentTarget, authorId: string, text: string) =>
  ask(server().from('comments').insert({ ...target, author_id: authorId, text }));
export const deleteComment = (id: string) => ask(server().from('comments').delete().eq('id', id));

// ---------- Fotos ----------

export const WAITING = 'Tu foto quedó en espera. Se publica en cuanto el equipo de Malla la revise.';

const photos = () => server().storage.from('fotos');

export async function uploadPhoto(me: Me, photo: Photo): Promise<string> {
  const extension = photo.blob.type === 'image/webp' ? 'webp' : 'jpg';
  const image = `${me.id}/${crypto.randomUUID()}.${extension}`;
  await ask(
    photos().upload(image, photo.blob, { contentType: photo.blob.type, cacheControl: '31536000' }),
  );
  return image;
}

/**
 * Pide revisar una foto ya subida. Regresa true si quedó en espera de moderación.
 * Si la revisión no responde no se detiene aquí: la base no deja publicar sin revisar.
 */
export async function checkPhoto(image: string): Promise<boolean> {
  const { data, error } = await server().functions.invoke<{ status: string }>('revisar-foto', {
    body: { image },
  });
  if (error) {
    const response: unknown = (error as { context?: unknown }).context;
    const body = response instanceof Response ? await response.json().catch(() => null) : null;
    if (body?.error === 'limite_fotos') throw new Error('limite_fotos');
    return false;
  }
  if (data?.status === 'blocked') throw new Error('foto_no_permitida');
  return data?.status === 'pending';
}

/** Las fotos incluidas en la app empiezan con "/" y no viven en el servidor. */
export async function removePhotos(images: string[]): Promise<void> {
  const own = images.filter((image) => image && !image.startsWith('/'));
  if (own.length) await photos().remove(own);
}

/**
 * Sube las fotos, las revisa y luego guarda; si algo falla, no quedan fotos sueltas.
 * Regresa true si lo guardado espera a moderación.
 */
async function withPhotos(
  me: Me,
  list: Photo[],
  save: (images: string[]) => Promise<unknown>,
): Promise<boolean> {
  const images: string[] = [];
  try {
    for (const photo of list) images.push(await uploadPhoto(me, photo));
    const waiting = (await Promise.all(images.map(checkPhoto))).includes(true);
    await save(images);
    if (waiting) flash(WAITING);
    return waiting;
  } catch (error) {
    await removePhotos(images).catch(() => {});
    throw error;
  }
}

export type PostDraft = {
  author_id: string;
  group_id: string | null;
  caption: string;
  place: string | null;
  point: Point | null;
};

export const publish = (me: Me, photo: Photo | null, { point, ...draft }: PostDraft) =>
  withPhotos(me, photo ? [photo] : [], ([image]) =>
    ask(
      server()
        .from('posts')
        .insert({
          ...draft,
          lat: point?.lat ?? null,
          lng: point?.lng ?? null,
          ...(photo && image ? { image, width: photo.width, height: photo.height } : {}),
        }),
    ),
  );

export async function deletePost(id: string, images: string[]): Promise<void> {
  await ask(server().from('posts').delete().eq('id', id));
  await removePhotos(images);
}

// ---------- Fotos en espera (solo moderación) ----------

export type HeldPhoto = {
  id: string;
  kind: 'posts' | 'stories' | 'listings' | 'profiles';
  handle: string;
  text: string;
  images: string[];
  created_at: string;
};
export const getHeldPhotos = () => ask<HeldPhoto[]>(server().rpc('held_photos'));
export const decidePhoto = async (held: string, approve: boolean) =>
  removePhotos(await ask<string[]>(server().rpc('decide_photo', { held, approve })));

// ---------- Páginas y verificados ----------

export const getMyPages = () => ask<Person[]>(server().rpc('my_pages'));
export const createPage = (page: { handle: string; name: string; bio: string; category: string }) =>
  ask(server().rpc('create_page', page));
export async function deletePage(id: string): Promise<void> {
  await removePhotos(await ask<string[]>(server().rpc('delete_page', { page: id })));
}
export const setVerified = (id: string, on: boolean) =>
  ask(server().rpc('set_verified', { who: id, on_off: on }));

// ---------- Grupos ----------

export const getGroups = (search?: string) =>
  ask<Group[]>(server().rpc('local_groups', search ? { search: expand(search) } : {}));
export const getGroup = async (id: string) =>
  (await ask<Group[]>(server().rpc('local_groups', { only_group: id })))[0] ?? null;
export type GroupDraft = { name: string; about: string; place: string | null };
export const createGroup = (draft: GroupDraft) =>
  ask<string>(server().rpc('create_group', draft));
export const updateGroup = (id: string, draft: GroupDraft) =>
  ask(server().from('groups').update(draft).eq('id', id));
export const deleteGroup = (id: string) => ask(server().from('groups').delete().eq('id', id));
export const setMember = (id: string, on: boolean) =>
  ask(
    on
      ? server().from('group_members').insert({ group_id: id })
      : server().from('group_members').delete().eq('group_id', id),
  );

// ---------- Historias ----------

export async function getStories(handle: string): Promise<Story[]> {
  const rows = await ask<Story[]>(server().rpc('live_stories', { of_handle: handle }));
  return rows.map((row) => ({ ...row, alt: row.text || `Historia de @${handle}` }));
}
/** Quién tiene una historia viva y cuál es la más nueva. */
export const getStoriesNow = () =>
  ask<{ author_id: string; story: string }[]>(server().rpc('stories_now'));
export const publishStory = (me: Me, photo: Photo, authorId: string, text: string) =>
  withPhotos(me, [photo], ([image]) =>
    ask(server().from('stories').insert({ author_id: authorId, image, text })),
  );
export async function deleteStory(id: string, images: string[]): Promise<void> {
  await ask(server().from('stories').delete().eq('id', id));
  await removePhotos(images);
}
export const cleanStories = async () =>
  removePhotos(await ask<string[]>(server().rpc('clean_stories')));

// ---------- Marketplace ----------

export type Listing = {
  id: string;
  title: string;
  price: number;
  category: string;
  condition: string | null;
  description: string;
  images: string[];
  place: string;
  sold: boolean;
  created_at: string;
  has_phone: boolean;
  phone: string | null;
  saved: boolean;
  mine: boolean;
  can_delete: boolean;
  seller_id: string;
  handle: string;
  name: string;
  kind: Person['kind'];
  avatar: string | null;
  verified: boolean;
  seller_since: string;
};
export type MarketQuery = {
  search?: string;
  in_category?: string;
  min_price?: number;
  max_price?: number;
  sort?: 'recent' | 'cheap' | 'expensive';
  by_seller?: string;
  only_saved?: boolean;
};
export const MARKET_PAGE = 20;
export const getListings = (query: MarketQuery, skip = 0) =>
  ask<Listing[]>(
    server().rpc('market', {
      ...query,
      ...(query.search ? { search: expand(query.search) } : {}),
      skip,
      max_rows: MARKET_PAGE,
    }),
  );
export const getListing = async (id: string) =>
  (await ask<Listing[]>(server().rpc('market', { only_listing: id })))[0] ?? null;

export type ListingDraft = Pick<
  Listing,
  'title' | 'price' | 'category' | 'condition' | 'description' | 'place' | 'phone'
>;
export const createListing = (me: Me, list: Photo[], sellerId: string, draft: ListingDraft) =>
  withPhotos(me, list, (images) =>
    ask(server().from('listings').insert({ ...draft, seller_id: sellerId, images })),
  );
export const updateListing = (id: string, change: Partial<ListingDraft> & { sold?: boolean }) =>
  ask(server().from('listings').update(change).eq('id', id));
export async function deleteListing(id: string, images: string[]): Promise<void> {
  await ask(server().from('listings').delete().eq('id', id));
  await removePhotos(images);
}
export const setSaved = (id: string, on: boolean) =>
  ask(
    on
      ? server().from('saves').insert({ listing_id: id })
      : server().from('saves').delete().eq('listing_id', id),
  );

// ---------- Buzón y pioneros ----------

export type Message = { id: string; from_team: boolean; text: string; created_at: string };
export type Thread = Pick<Person, 'handle' | 'name' | 'kind' | 'avatar' | 'verified'> & {
  user_id: string;
  last_text: string;
  last_from_team: boolean;
  last_at: string;
  unread: number;
  city: string | null;
  state: string | null;
};
/** Sin `userId` es mi conversación con Malla; con él, la que atiende moderación. */
export const getMessages = (userId?: string) =>
  ask<Message[]>(server().rpc('read_messages', userId ? { of_user: userId } : {}));
export const sendMessage = (message: string, userId?: string) =>
  ask(server().rpc('send_message', userId ? { message, to_user: userId } : { message }));
export const getInbox = () => ask<Thread[]>(server().rpc('inbox'));

export type City = { city: string; state: string; turn: number };
export const getMyCity = async () => (await ask<City[]>(server().rpc('my_city')))[0] ?? null;
export const claimCity = (city: string, state: string) =>
  ask(server().rpc('claim_city', { city, state }));

// ---------- Avisos ----------

export type Notice = {
  kind: 'follow' | 'comment' | 'like';
  /** La cuenta que lo recibió: la persona o una de sus páginas. */
  account_name: string;
  is_page: boolean;
  post_id: string | null;
  listing_id: string | null;
  total: number;
  // Quién fue. En los me gusta viene vacío: solo se dice cuántos.
  handle: string | null;
  name: string | null;
  avatar: string | null;
  verified: boolean | null;
  actor_kind: Person['kind'] | null;
  text: string;
  image: string | null;
  last_at: string;
  unread: boolean;
};
export const getNotices = () => ask<Notice[]>(server().rpc('my_notices'));
export const seeNotices = () => ask(server().rpc('see_notices'));
export const registerDevice = () => ask<string>(server().rpc('register_device'));
export const forgetDevice = (device: string) => ask(server().rpc('forget_device', { device }));

// ---------- Reportes ----------

export const REPORT_REASONS = [
  'Es spam o un engaño',
  'Es ofensivo o acosa a alguien',
  'Muestra datos o fotos privadas',
  'Es peligroso o ilegal',
];

export type ReportTarget =
  | { post_id: string }
  | { comment_id: string }
  | { listing_id: string }
  | { story_id: string }
  | { profile_id: string }
  | { group_id: string };

/** Reportar dos veces lo mismo cuenta una sola vez. */
export async function sendReport(target: ReportTarget, reason: string): Promise<void> {
  try {
    await ask(server().from('reports').insert({ ...target, reason }));
  } catch (error) {
    if (!(error instanceof Error && error.message.includes('duplicate key'))) throw error;
  }
}

export type Report = {
  target: string;
  target_type: 'post' | 'comment' | 'listing' | 'story' | 'profile' | 'group';
  post_id: string | null;
  listing_id: string | null;
  group_id: string | null;
  images: string[];
  /** Vacío si el grupo ya no tiene quien lo cuide. */
  author_id: string | null;
  handle: string | null;
  text: string;
  reasons: string[];
  total: number;
};
export const getReports = () => ask<Report[]>(server().rpc('open_reports'));
export const dismissReports = (report: Report) =>
  ask(server().from('reports').delete().eq(`${report.target_type}_id`, report.target));
export const banAccount = (id: string) => ask(server().rpc('ban_account', { who: id }));

export async function deleteAccount(me: Me): Promise<void> {
  // El tope por persona es de 200 fotos: caben en una sola lista.
  const files = await ask<{ name: string }[]>(photos().list(me.id, { limit: 1000 }));
  if (files.length) await ask(photos().remove(files.map((file) => `${me.id}/${file.name}`)));
  await ask(server().rpc('delete_my_account'));
}
