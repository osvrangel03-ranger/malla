import { useEffect, useState } from 'react';

declare const __VERSION__: string;

/** Página de descarga. El archivo de versión solo trae números: el enlace va fijo aquí. */
const SITE = 'https://osvrangel03-ranger.github.io/malla/';
const EVERY_MS = 60 * 60_000;
const DISMISSED = 'malla:actualizacion:v1';

export type Update = { version: string; required: boolean; url: string };

const isVersion = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value);

export function isNewer(candidate: string, current: string): boolean {
  const [a, b] = [candidate, current].map((version) => version.split('.').map(Number));
  const index = a!.findIndex((part, i) => part !== b![i]);
  return index >= 0 && a![index]! > b![index]!;
}

/** Qué avisar con lo que dice la página, o null si ya está al día. */
export function readUpdate(data: unknown, current: string): Update | null {
  const { version, minimum } = (data ?? {}) as { version?: unknown; minimum?: unknown };
  if (!isVersion(version) || !isNewer(version, current)) return null;
  return {
    version,
    required: isVersion(minimum) && isNewer(minimum, current),
    url: `${SITE}Malla-Beta.apk?v=${version}`,
  };
}

/** Solo en la app de Android: la versión web se actualiza sola. */
export function useUpdate() {
  const [update, setUpdate] = useState<Update | null>(null);

  useEffect(() => {
    if (!window.MallaAndroid) return;
    let last = 0;
    const check = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < EVERY_MS) return;
      last = Date.now();
      try {
        const response = await fetch(`${SITE}version.json`, { cache: 'no-store' });
        if (!response.ok) return;
        const found = readUpdate(await response.json(), __VERSION__);
        const hidden = !found?.required && localStorage.getItem(DISMISSED) === found?.version;
        setUpdate(hidden ? null : found);
      } catch {
        // Sin internet no hay aviso; se intenta otra vez al volver a la app.
        last = 0;
      }
    };
    void check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  const dismiss = () => {
    if (update) localStorage.setItem(DISMISSED, update.version);
    setUpdate(null);
  };
  return { update, dismiss };
}
