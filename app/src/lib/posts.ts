import { useEffect } from 'react';
import * as api from './api';
import { onPersonChange, requireMe } from './session';
import type { Post } from './social';
import { createStore } from './store';
import { explain } from './supabase';

// Las publicaciones se guardan una sola vez: un me gusta se ve igual en la lista y al abrirla,
// y al volver atrás la lista sigue donde estaba.
type List = { ids: string[]; done: boolean; loading: boolean; error: string | null };
type State = { posts: Record<string, Post>; lists: Record<string, List> };

const EMPTY: List = { ids: [], done: false, loading: false, error: null };
const store = createStore<State>({ posts: {}, lists: {} });
let generation = 0;

/** Olvida las listas; las pantallas abiertas las vuelven a pedir. */
export function resetPosts(): void {
  generation += 1;
  store.set({ posts: {}, lists: {} });
}
onPersonChange(resetPosts);

const setList = (key: string, change: Partial<List>) => {
  const { lists } = store.get();
  store.set({ lists: { ...lists, [key]: { ...(lists[key] ?? EMPTY), ...change } } });
};
const setPost = (id: string, change: (post: Post) => Partial<Post>) => {
  const { posts } = store.get();
  const post = posts[id];
  if (post) store.set({ posts: { ...posts, [id]: { ...post, ...change(post) } } });
};

export async function loadMore(key: string, query: api.ListQuery): Promise<void> {
  const list = store.get().lists[key] ?? EMPTY;
  if (list.loading || list.done) return;
  const started = generation;
  setList(key, { loading: true, error: null });
  try {
    const last = store.get().posts[list.ids.at(-1) ?? ''];
    const found =
      query === 'explore'
        ? await api.getExplore(list.ids.length)
        : await api.getPosts({ ...query, ...(last ? { before: last.createdAt } : {}) });
    if (started !== generation) return;
    const posts = { ...store.get().posts };
    for (const post of found) posts[post.id] = post;
    store.set({ posts });
    setList(key, {
      ids: [...new Set([...list.ids, ...found.map((post) => post.id)])],
      done: found.length < api.PAGE_SIZE,
      loading: false,
    });
  } catch (error) {
    if (started === generation) setList(key, { loading: false, error: explain(error) });
  }
}

export function usePosts(key: string, query: api.ListQuery) {
  const { posts, lists } = store.use();
  const list = lists[key];
  const missing = !list;
  useEffect(() => {
    if (missing) void loadMore(key, query);
    // La clave identifica a la consulta.
  }, [key, missing]);
  return {
    ...(list ?? { ...EMPTY, loading: true }),
    posts: (list?.ids ?? []).flatMap((id) => posts[id] ?? []),
    more: () => void loadMore(key, query),
  };
}

export async function toggleLike(post: Post): Promise<void> {
  if (!requireMe()) return;
  const on = !post.liked;
  const apply = (liked: boolean) =>
    setPost(post.id, (current) =>
      current.liked === liked ? {} : { liked, likes: current.likes + (liked ? 1 : -1) },
    );
  apply(on);
  try {
    await api.setLike(post.id, on);
  } catch {
    apply(!on);
  }
}

export const setCommentCount = (id: string, comments: number) => setPost(id, () => ({ comments }));

export async function removePost(post: Post): Promise<void> {
  await api.deletePost(post.id, post.image ? [post.image] : []);
  resetPosts();
}
