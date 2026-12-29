import { forgetDevice, registerDevice } from './api';
import { projectKey, projectUrl } from './supabase';

/** Avisos en el teléfono. Solo existen en la app de Android. */
export type PhoneNotices = 'none' | 'off' | 'blocked' | 'on';

// Si la persona los apaga, no se vuelven a encender solos.
const OFF = 'malla:avisos-apagados:v1';

export const phoneNotices = (): PhoneNotices => window.MallaAndroid?.notices?.() ?? 'none';

export async function startPhoneNotices(): Promise<void> {
  const android = window.MallaAndroid;
  if (!android?.startNotices || !projectUrl || !projectKey) return;
  localStorage.removeItem(OFF);
  android.startNotices(projectUrl, projectKey, await registerDevice());
}

/** Al entrar se encienden: Android pregunta una vez si los permite. */
export function autoStartNotices(): void {
  if (phoneNotices() === 'off' && !localStorage.getItem(OFF)) {
    // Sin señal se intenta en la siguiente entrada.
    void startPhoneNotices().catch(() => {});
  }
}

/** Al cerrar sesión el teléfono deja de preguntar por esa cuenta. */
export function stopPhoneNotices(byPerson = false): void {
  if (byPerson) localStorage.setItem(OFF, '1');
  const device = window.MallaAndroid?.stopNotices?.();
  if (device) void forgetDevice(device).catch(() => {});
}
