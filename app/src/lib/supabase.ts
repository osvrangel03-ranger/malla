import { createClient } from '@supabase/supabase-js';

// La llave pública puede verse en la app: los permisos viven en las reglas de la base
// (../supabase/migrations). La llave secreta nunca va aquí.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;

/** null si esta copia de Malla se compiló sin servidor. */
export const supabase =
  url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;

export function server() {
  if (!supabase) throw new Error('sin_servidor');
  return supabase;
}

export function photoUrl(image: string): string {
  // Las fotos de Malla vienen incluidas en la app.
  return image.startsWith('/')
    ? image
    : server().storage.from('fotos').getPublicUrl(image).data.publicUrl;
}

const MESSAGES: [pattern: RegExp, text: string][] = [
  [/sin_servidor/, 'La red social todavía no está conectada en esta versión.'],
  [/limite_publicaciones/, 'Llegaste al límite de 20 publicaciones por día.'],
  [/limite_comentarios/, 'Vas muy rápido. Espera un poco para seguir comentando.'],
  [/limite_reportes/, 'Llegaste al límite de reportes por hoy.'],
  [/row-level security/, 'Tu cuenta no puede hacer esto.'],
  [/profiles_handle_key/, 'Ese usuario ya está ocupado.'],
  [/fetch|network|load failed/i, 'No hay conexión con Malla. Transporte sigue funcionando sin internet.'],
];

export function explain(error: unknown): string {
  const text = String((error as { message?: unknown } | null)?.message ?? error);
  return MESSAGES.find(([pattern]) => pattern.test(text))?.[1] ?? 'Algo falló. Inténtalo otra vez.';
}
