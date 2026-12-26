import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'malla:saved:v1';

function readSaved(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

let saved = readSaved();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function persist(next: string[]): void {
  saved = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Si el navegador bloquea localStorage, la app sigue funcionando en memoria.
  }
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): string[] {
  return saved;
}

export function toggleSaved(id: string): void {
  persist(saved.includes(id) ? saved.filter((item) => item !== id) : [...saved, id]);
}

export function useSaved() {
  const ids = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    ids,
    count: ids.length,
    isSaved: (id: string) => ids.includes(id),
    toggle: toggleSaved,
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      saved = readSaved();
      emit();
    }
  });
}
