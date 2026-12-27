import { useState } from 'react';
import type { FormEvent } from 'react';
import { createProfile, deleteAccount, updateProfile } from '../lib/api';
import type { Me } from '../lib/api';
import { BIO_MAX, HANDLE_PATTERN, NAME_MAX, RESERVED_HANDLE } from '../lib/social';
import { resetPosts } from '../lib/posts';
import { refreshMe, signIn, signOut, useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { useOverlay } from '../lib/useOverlay';
import { goBack, hrefFor } from '../lib/router';
import { ActionSheet } from '../components/ActionSheet';
import { LoadingBlock } from '../components/ui';

export function LoginView() {
  const { status, me, suggestedName, error } = useSession();
  const [accepted, setAccepted] = useState(false);

  if (status === 'loading') {
    return (
      <div className="view">
        <LoadingBlock lines={3} />
      </div>
    );
  }
  if (status === 'new') {
    return (
      <div className="view form-view">
        <h1>Elige tu usuario</h1>
        <p className="muted">Es lo que verán los demás. Tu correo nunca se muestra.</p>
        <ProfileForm initial={{ handle: '', name: suggestedName.slice(0, NAME_MAX), bio: '' }} />
        <button type="button" className="button button-plain" onClick={() => void signOut()}>
          Usar otra cuenta
        </button>
      </div>
    );
  }
  if (me) {
    return (
      <div className="view form-view">
        <h1>Ya estás dentro</h1>
        <p className="muted">Entraste como @{me.handle}.</p>
        <a className="button button-primary" href={hrefFor({ name: 'explore' })}>
          Ir a Explorar
        </a>
      </div>
    );
  }
  return (
    <div className="view form-view">
      <h1>Entra a Malla</h1>
      <p className="muted">Para publicar, comentar y seguir a tu gente. Ver y usar Transporte no pide cuenta.</p>
      <label className="form-check">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => setAccepted(event.target.checked)}
        />
        <span>
          Tengo 18 años o más y acepto las{' '}
          <a href={hrefFor({ name: 'rules' })}>reglas y el aviso de privacidad</a>.
        </span>
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="button button-primary"
        disabled={!accepted}
        onClick={() => void signIn()}
      >
        Continuar con Google
      </button>
    </div>
  );
}

export function EditProfileView({ me }: { me: Me }) {
  const sheet = useOverlay();
  return (
    <div className="view form-view">
      <h1>Editar perfil</h1>
      <ProfileForm initial={me} id={me.id} />
      <button
        type="button"
        className="button button-outline"
        onClick={() => {
          void signOut();
          goBack({ name: 'me' });
        }}
      >
        Cerrar sesión
      </button>
      <button type="button" className="button button-plain is-danger" onClick={sheet.show}>
        Borrar mi cuenta
      </button>
      {sheet.open ? (
        <ActionSheet
          title="¿Borrar tu cuenta?"
          note="Se borran tu perfil, tus fotos, comentarios y me gusta. No se puede deshacer."
          options={['Borrar mi cuenta para siempre']}
          onPick={async () => {
            await deleteAccount(me);
            sheet.hide();
            await signOut();
          }}
          onClose={sheet.hide}
        />
      ) : null}
    </div>
  );
}

type ProfileFormProps = { initial: { handle: string; name: string; bio: string }; id?: string };

/** Con `id` edita el perfil; sin él, lo crea. */
function ProfileForm({ initial, id }: ProfileFormProps) {
  const [handle, setHandle] = useState(initial.handle);
  const [name, setName] = useState(initial.name);
  const [bio, setBio] = useState(initial.bio);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (RESERVED_HANDLE.test(handle)) {
      setError('Ese usuario está reservado. Elige otro.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const draft = { handle, name: name.trim(), bio: bio.trim() };
      await (id ? updateProfile(id, draft) : createProfile(draft));
      resetPosts();
      await refreshMe();
      if (id) goBack({ name: 'me' });
      else window.location.replace(hrefFor({ name: 'explore' }));
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)}>
      <label>
        Usuario
        <input
          value={handle}
          onChange={(event) => setHandle(event.target.value.toLowerCase().replace(/\s/g, '_'))}
          required
          pattern={HANDLE_PATTERN}
          title="De 3 a 20 letras sin acento, números, punto o guion bajo"
          maxLength={20}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
        />
        <small>De 3 a 20: letras sin acento, números, punto o guion bajo.</small>
      </label>
      <label>
        Nombre
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={NAME_MAX}
          autoComplete="off"
        />
      </label>
      <label>
        Sobre ti (opcional)
        <textarea
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={BIO_MAX}
          rows={3}
        />
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="button button-primary" disabled={busy}>
        {busy ? 'Guardando…' : id ? 'Guardar' : 'Crear mi perfil'}
      </button>
    </form>
  );
}
