import { createClient } from '@supabase/supabase-js';

// La llave pública puede verse en la app: los permisos viven en las reglas de la base
// (../supabase/migrations). La llave secreta nunca va aquí.
export const projectUrl = import.meta.env.VITE_SUPABASE_URL;
export const projectKey = import.meta.env.VITE_SUPABASE_KEY;

/** null si esta copia de Malla se compiló sin servidor. */
export const supabase =
  projectUrl && projectKey
    ? createClient(projectUrl, projectKey, { auth: { flowType: 'pkce' } })
    : null;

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
  [/limite_historias/, 'Llegaste al límite de 10 historias por día.'],
  [/limite_articulos/, 'Llegaste al límite de 10 artículos por día.'],
  [/limite_paginas/, 'Puedes tener hasta 5 páginas.'],
  [/limite_grupos/, 'Puedes crear hasta 5 grupos.'],
  [/foto_no_permitida/, 'Esa foto no se puede publicar: parece tener contenido sexual o violento. Si es un error, escribe a Malla.'],
  [/foto_sin_revisar/, 'No pudimos revisar tu foto. Inténtalo otra vez en un momento.'],
  [/limite_fotos/, 'Subiste muchas fotos hoy. Inténtalo mañana.'],
  [/limite_espera/, 'Ya tienes 5 publicaciones en espera. Deja que las revisemos primero.'],
  [/falta_whatsapp/, 'Pon un WhatsApp para que te escriban por el artículo.'],
  [/telefono/, 'El teléfono debe tener 10 dígitos.'],
  [/limite_mensajes/, 'Ya mandaste muchos mensajes hoy. Te leemos y te contestamos.'],
  [/usuario_fijo/, 'El usuario se elige una sola vez y no se puede cambiar.'],
  [/texto_repetido/, 'Ya escribiste eso mismo hace poco.'],
  [/muchos_enlaces/, 'Pon dos enlaces como máximo.'],
  [/usuario_reservado/, 'Ese nombre está reservado. Elige otro.'],
  [/cuenta_suspendida/, 'Esta cuenta está suspendida.'],
  [/es_moderador/, 'No se puede suspender a quien modera.'],
  [/sin_permiso|row-level security|permission denied/, 'Tu cuenta no puede hacer esto.'],
  [/profiles_handle_key/, 'Ese usuario ya está ocupado.'],
  [/fetch|network|load failed/i, 'No hay conexión con Malla. Rutas Públicas sigue funcionando sin internet.'],
];

export function explain(error: unknown): string {
  const text = String((error as { message?: unknown } | null)?.message ?? error);
  return MESSAGES.find(([pattern]) => pattern.test(text))?.[1] ?? 'Algo falló. Inténtalo otra vez.';
}
