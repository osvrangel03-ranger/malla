import { useSyncExternalStore } from 'react';
import { CloseIcon } from './Icons';

// Un aviso que sobrevive al cambio de pantalla, para lo que pasa después de publicar.
let message = '';
const listeners = new Set<() => void>();

export function flash(text: string) {
  message = text;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function Flash() {
  const text = useSyncExternalStore(subscribe, () => message);
  return (
    <div className="flash-region" role="status">
      {text ? (
        <p className="flash">
          <span>{text}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => flash('')}>
            <CloseIcon size={20} />
          </button>
        </p>
      ) : null}
    </div>
  );
}
