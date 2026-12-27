import { useSyncExternalStore } from 'react';
import { DEFAULT_FOLLOWS } from './social';

// Me gusta, comentarios y seguidos viven solo en este teléfono: no hay servidor.
const STORAGE_KEY = 'malla:social:v1';
export const COMMENT_MAX = 280;

export type MyComment = { id: string; postId: string; text: string };

type SocialState = {
  likes: string[];
  follows: string[];
  seen: string[];
  comments: MyComment[];
};

const EMPTY: SocialState = { likes: [], follows: DEFAULT_FOLLOWS, seen: [], comments: [] };

function strings(value: unknown, fallback: string[]): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : fallback;
}

function isComment(value: unknown): value is MyComment {
  const item = value as MyComment | null;
  return (
    typeof item === 'object' &&
    item !== null &&
    typeof item.id === 'string' &&
    typeof item.postId === 'string' &&
    typeof item.text === 'string'
  );
}

function read(): SocialState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = (JSON.parse(raw) ?? {}) as Partial<Record<keyof SocialState, unknown>>;
    return {
      likes: strings(parsed.likes, []),
      follows: strings(parsed.follows, DEFAULT_FOLLOWS),
      seen: strings(parsed.seen, []),
      comments: Array.isArray(parsed.comments) ? parsed.comments.filter(isComment) : [],
    };
  } catch {
    return EMPTY;
  }
}

let state = read();
const listeners = new Set<() => void>();

function update(change: Partial<SocialState>): void {
  state = { ...state, ...change };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Sin localStorage la app sigue funcionando en memoria.
  }
  for (const listener of listeners) listener();
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

export const toggleLike = (id: string) => update({ likes: toggle(state.likes, id) });
export const toggleFollow = (id: string) => update({ follows: toggle(state.follows, id) });

export function markSeen(accountId: string): void {
  if (!state.seen.includes(accountId)) update({ seen: [...state.seen, accountId] });
}

export function addComment(postId: string, text: string): void {
  const clean = text.trim().slice(0, COMMENT_MAX);
  if (!clean) return;
  const id = `yo-${Date.now()}-${state.comments.length}`;
  update({ comments: [...state.comments, { id, postId, text: clean }] });
}

export function removeComment(id: string): void {
  update({ comments: state.comments.filter((comment) => comment.id !== id) });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSocial(): SocialState {
  return useSyncExternalStore(subscribe, () => state);
}
