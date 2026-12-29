import { cleanStories, getMe, getMyPages } from './api';
import type { Me } from './api';
import { autoStartNotices, stopPhoneNotices } from './notices';
import { hrefFor } from './router';
import type { Person } from './social';
import { createStore } from './store';
import { explain, server, supabase } from './supabase';

type Session = {
  /** 'new': ya entró con Google, pero le falta elegir su usuario. */
  status: 'loading' | 'out' | 'new' | 'in';
  me: Me | null;
  /** Páginas que maneja: puede publicar a nombre de ellas. */
  pages: Person[];
  /** Nombre de su cuenta de Google, solo para sugerirlo al crear el perfil. */
  suggestedName: string;
  error: string | null;
};

const store = createStore<Session>({
  status: supabase ? 'loading' : 'out',
  me: null,
  pages: [],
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
    const [me, pages] = await Promise.all([getMe(), getMyPages()]);
    if (wanted !== userId) return;
    const now = store.get();
    // Sin cambios no se avisa: así revisar avisos nuevos no redibuja la app.
    if (JSON.stringify([now.me, now.pages]) === JSON.stringify([me, pages]) && me) return;
    store.set({ me, pages, status: me ? 'in' : 'new', error: null });
    if (!me) window.location.hash = hrefFor({ name: 'login' });
    else autoStartNotices();
  } catch (error) {
    if (wanted === userId) store.set({ status: 'out', error: explain(error) });
  }
}

supabase?.auth.onAuthStateChange((_event, session) => {
  const nextId = session?.user.id ?? null;
  if (nextId === userId && store.get().status !== 'loading') return;
  userId = nextId;
  const suggestedName = String(session?.user.user_metadata.name ?? '');
  store.set({ me: null, pages: [], suggestedName, status: nextId ? 'loading' : 'out' });
  // Supabase pide no llamar a su cliente dentro de este aviso.
  window.setTimeout(() => {
    void refreshMe();
    for (const listener of listeners) listener();
    // Las historias vencidas dejan de ocupar espacio.
    if (nextId) void cleanStories().catch(() => {});
    else stopPhoneNotices();
  });
});

// Busca mensajes nuevos al volver a la app y cada dos minutos.
const checkNotices = () => {
  if (store.get().status === 'in' && document.visibilityState === 'visible') void refreshNotices();
};
async function refreshNotices(): Promise<void> {
  const wanted = userId;
  try {
    const me = await getMe();
    const now = store.get().me;
    if (wanted === userId && me && JSON.stringify(me) !== JSON.stringify(now)) store.set({ me });
  } catch {
    // Sin señal se vuelve a intentar después.
  }
}
document.addEventListener('visibilitychange', checkNotices);
window.setInterval(checkNotices, 120_000);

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
