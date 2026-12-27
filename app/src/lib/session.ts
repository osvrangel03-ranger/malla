import { getMe } from './api';
import type { Me } from './api';
import { hrefFor } from './router';
import { createStore } from './store';
import { explain, server, supabase } from './supabase';

type Session = {
  /** 'new': ya entró con Google, pero le falta elegir su usuario. */
  status: 'loading' | 'out' | 'new' | 'in';
  me: Me | null;
  /** Nombre de su cuenta de Google, solo para sugerirlo al crear el perfil. */
  suggestedName: string;
  error: string | null;
};

const store = createStore<Session>({
  status: supabase ? 'loading' : 'out',
  me: null,
  suggestedName: '',
  // Google o Supabase regresan el motivo en la dirección cuando algo sale mal.
  error: /[?&#]error(_code|_description)?=/.test(window.location.href)
    ? 'No se pudo entrar. Inténtalo otra vez.'
    : null,
});
export const useSession = store.use;

type Listener = () => void;
const listeners = new Set<Listener>();
/** Avisa cuando cambia la persona, para volver a pedir lo que depende de ella. */
export const onPersonChange = (listener: Listener) => void listeners.add(listener);

let userId: string | null = null;

export async function refreshMe(): Promise<void> {
  const wanted = userId;
  if (!wanted) return;
  try {
    const me = await getMe();
    if (wanted !== userId) return;
    store.set({ me, status: me ? 'in' : 'new', error: null });
    if (!me) window.location.hash = hrefFor({ name: 'login' });
  } catch (error) {
    if (wanted === userId) store.set({ status: 'out', error: explain(error) });
  }
}

supabase?.auth.onAuthStateChange((_event, session) => {
  const nextId = session?.user.id ?? null;
  if (nextId === userId && store.get().status !== 'loading') return;
  userId = nextId;
  const suggestedName = String(session?.user.user_metadata.name ?? '');
  store.set({ me: null, suggestedName, status: nextId ? 'loading' : 'out' });
  // Supabase pide no llamar a su cliente dentro de este aviso.
  window.setTimeout(() => {
    void refreshMe();
    for (const listener of listeners) listener();
  });
});

// Si la app abrió sin señal, se recupera sola al volver internet.
window.addEventListener('online', () => {
  if (store.get().status === 'out') void refreshMe();
});

export async function signIn(): Promise<void> {
  store.set({ error: null });
  try {
    const { error } = await server().auth.signInWithOAuth({
      provider: 'google',
      options: {
        // Google no permite entrar dentro de un WebView: en Android se abre el navegador
        // y regresa por este enlace propio de la app.
        redirectTo: window.MallaAndroid
          ? 'mx.malla.prueba://entrar'
          : window.location.origin + window.location.pathname,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw error;
  } catch (error) {
    store.set({ error: explain(error) });
  }
}

export const signOut = () => server().auth.signOut({ scope: 'local' });

/** Devuelve a la persona o la manda a entrar. */
export function requireMe(): Me | null {
  const { me } = store.get();
  if (!me) window.location.hash = hrefFor({ name: 'login' });
  return me;
}
