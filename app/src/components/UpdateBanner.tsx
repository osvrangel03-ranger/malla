import { useUpdate } from '../lib/update';
import { CloseIcon } from './Icons';

/** Aviso de versión nueva. Si es obligatoria no se puede cerrar. */
export function UpdateBanner() {
  const { update, dismiss } = useUpdate();
  if (!update) return null;
  return (
    <aside className="update-banner" aria-label="Versión nueva de Malla">
      <p>
        <strong>Hay una versión nueva</strong>
        <span>
          {update.required
            ? 'Actualiza para seguir publicando. Tu cuenta se queda igual.'
            : 'Descárgala e instálala encima. Tu cuenta se queda igual.'}
        </span>
      </p>
      <a className="button button-primary" href={update.url}>
        Actualizar
      </a>
      {update.required ? null : (
        <button type="button" aria-label="Ahora no" onClick={dismiss}>
          <CloseIcon size={20} />
        </button>
      )}
    </aside>
  );
}
