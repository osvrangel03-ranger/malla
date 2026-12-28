import { getStoriesNow } from './api';
import { createStore } from './store';
import { supabase } from './supabase';

// Solo de este teléfono: qué historias de Malla ya se vieron y cuáles gustaron.
const STORAGE_KEY = 'malla:historias:v1';
type StoryState = { likes: string[]; seen: string[] };

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

function read(): StoryState {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as StoryState;
    return { likes: strings(saved.likes), seen: strings(saved.seen) };
  } catch {
    return { likes: [], seen: [] };
  }
}

const store = createStore(read());
export const useStories = store.use;

function update(change: Partial<StoryState>): void {
  store.set(change);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store.get()));
  } catch {
    // Sin localStorage la app sigue funcionando en memoria.
  }
}

export function toggleStoryLike(id: string): void {
  const { likes } = store.get();
  update({ likes: likes.includes(id) ? likes.filter((item) => item !== id) : [...likes, id] });
}

let queue: string[] = [];
export const setStoryQueue = (handles: string[]) => void (queue = handles);
export const nextStory = (handle: string): string | null => queue.includes(handle) ? (queue[queue.indexOf(handle) + 1] ?? null) : null;

export function markSeen(key: string): void {
  const { seen } = store.get();
  // Las historias duran un día: con las últimas 200 sobra.
  if (!seen.includes(key)) update({ seen: [...seen, key].slice(-200) });
}

/** Historias vivas de toda la zona, por cuenta: con esto se pinta el aro donde salga un avatar. */
const rings = createStore<{ live: Record<string, string> }>({ live: {} });
export const useRings = rings.use;
export async function refreshRings(): Promise<void> {
  if (!supabase || document.visibilityState !== 'visible') return;
  try {
    const now = await getStoriesNow();
    rings.set({ live: Object.fromEntries(now.map((item) => [item.author_id, item.story])) });
  } catch {
    // Sin señal se quedan los aros que ya había.
  }
}
void refreshRings();
document.addEventListener('visibilitychange', () => void refreshRings());
window.setInterval(() => void refreshRings(), 300_000);
