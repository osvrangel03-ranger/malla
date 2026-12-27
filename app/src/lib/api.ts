import { server } from './supabase';
import type { Comment, Person, Post, Profile } from './social';

type Result<T> = { data: T | null; error: { message: string } | null };

/** Convierte la respuesta de Supabase en datos o en un error normal. */
async function ask<T>(request: PromiseLike<Result<unknown>>): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data as T;
}

type FeedRow = Omit<Post, 'author' | 'size' | 'link' | 'createdAt'> & {
  author_id: string;
  handle: string;
  name: string;
  kind: Person['kind'];
  width: number;
  height: number;
  link_label: string | null;
  link_href: string | null;
  created_at: string;
};

const toPost = (row: FeedRow): Post => ({
  id: row.id,
  author: { id: row.author_id, handle: row.handle, name: row.name, kind: row.kind },
  image: row.image,
  size: [row.width, row.height],
  alt: row.alt,
  caption: row.caption,
  place: row.place,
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
};

export const PAGE_SIZE = 12;

export async function getPosts(query: FeedQuery): Promise<Post[]> {
  const rows = await ask<FeedRow[]>(server().rpc('feed', { ...query, max_rows: PAGE_SIZE }));
  return rows.map(toPost);
}

export type Me = Person & { bio: string; is_moderator: boolean; is_banned: boolean };

export const getMe = async () => (await ask<Me[]>(server().rpc('me')))[0] ?? null;
export const getFollows = () => ask<Person[]>(server().rpc('my_follows'));
export const getProfile = async (handle: string) =>
  (await ask<Profile[]>(server().rpc('profile_page', { of_handle: handle })))[0] ?? null;
export const getComments = (postId: string) =>
  ask<Comment[]>(server().rpc('post_comments', { of_post: postId }));

export type ProfileDraft = { handle: string; name: string; bio: string };
export const createProfile = (draft: ProfileDraft) => ask(server().from('profiles').insert(draft));
export const updateProfile = (id: string, draft: ProfileDraft) =>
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

export const sendComment = (postId: string, text: string) =>
  ask(server().from('comments').insert({ post_id: postId, text }));
export const deleteComment = (id: string) => ask(server().from('comments').delete().eq('id', id));

const photos = () => server().storage.from('fotos');

export async function publish(
  me: Me,
  photo: { blob: Blob; width: number; height: number },
  text: { caption: string; place: string | null },
): Promise<void> {
  const extension = photo.blob.type === 'image/webp' ? 'webp' : 'jpg';
  const image = `${me.id}/${crypto.randomUUID()}.${extension}`;
  await ask(
    photos().upload(image, photo.blob, { contentType: photo.blob.type, cacheControl: '31536000' }),
  );
  try {
    const { width, height } = photo;
    await ask(server().from('posts').insert({ image, width, height, ...text }));
  } catch (error) {
    await photos().remove([image]);
    throw error;
  }
}

export async function deletePost(id: string, image: string): Promise<void> {
  await ask(server().from('posts').delete().eq('id', id));
  if (!image.startsWith('/')) await photos().remove([image]);
}

export const REPORT_REASONS = [
  'Es spam o un engaño',
  'Es ofensivo o acosa a alguien',
  'Muestra datos o fotos privadas',
  'Es peligroso o ilegal',
];

export type ReportTarget = { post_id: string } | { comment_id: string };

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
  target_type: 'post' | 'comment';
  post_id: string;
  image: string;
  author_id: string;
  handle: string;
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
