import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  checkPhoto,
  createPage,
  createProfile,
  deleteAccount,
  deletePage,
  getProfile,
  removePhotos,
  updateProfile,
  uploadPhoto,
  WAITING,
} from '../lib/api';
import { flash } from '../components/Flash';
import { Count } from '../components/Count';
import type { Me } from '../lib/api';
import type { Photo } from '../lib/photo';
import type { Point, Profile } from '../lib/social';
import { BIO_MAX, HANDLE_PATTERN, isPage, NAME_MAX, RESERVED_HANDLE } from '../lib/social';
import { resetPosts } from '../lib/posts';
import { refreshMe, signIn, signOut, useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { cleanPhone, formatPhone } from '../lib/format';
import { useOverlay } from '../lib/useOverlay';
import { goBack, hrefFor } from '../lib/router';
import { forgetPhones, rememberPhone } from '../lib/phones';
import { useZone } from '../lib/zone';
import { ActionSheet } from '../components/ActionSheet';
import { Avatar } from '../components/Avatar';
import { PhotoInput, usePreview } from '../components/PhotoInput';
import { PhoneField } from '../components/PhoneField';
import { PlaceField } from '../components/PlaceField';
import { ErrorState, LoadingBlock, Missing } from '../components/ui';

export function LoginView() {
  const { status, me, suggestedName, error } = useSession();
  const { place } = useZone();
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
        <NewProfileForm name={suggestedName.slice(0, NAME_MAX)} />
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
        <a
          className="button button-primary"
          href={hrefFor({ name: place === 'inside' ? 'home' : 'pioneer' })}
        >
          Continuar
        </a>
      </div>
    );
  }
  return (
    <div className="view form-view">
      <h1>Entra a Malla</h1>
      <p className="muted">Para publicar, comentar y seguir a tu gente. Ver y usar Rutas Públicas no pide cuenta.</p>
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

/** Mi perfil o, con `handle`, una de mis páginas. */
export function EditProfileView({ me, handle = me.handle }: { me: Me; handle?: string }) {
  const [account, setAccount] = useState<Profile | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    // Solo al abrir: si cambia el usuario al guardar, no se vuelve a pedir.
    getProfile(handle)
      .then(setAccount)
      .catch((cause: unknown) => setError(explain(cause)));
  }, []);

  if (error) {
    return (
      <div className="view">
        <ErrorState message={error} />
      </div>
    );
  }
  if (account === undefined) {
    return (
      <div className="view">
        <LoadingBlock lines={4} />
      </div>
    );
  }
  if (!account?.mine) return <Missing />;
  return (
    <div className="view form-view">
      <EditForm me={me} account={account} />
      {account.id === me.id ? <AccountActions me={me} /> : null}
      {account.kind === 'page' ? <DeletePage account={account} /> : null}
    </div>
  );
}

function AccountActions({ me }: { me: Me }) {
  const sheet = useOverlay();
  return (
    <>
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
          note="Se borran tu perfil, tus páginas, fotos, artículos, comentarios, mensajes y me gusta. No se puede deshacer."
          options={['Borrar mi cuenta para siempre']}
          onPick={async () => {
            await deleteAccount(me);
            forgetPhones(me.id);
            sheet.hide();
            await signOut();
          }}
          onClose={sheet.hide}
        />
      ) : null}
    </>
  );
}

function DeletePage({ account }: { account: Profile }) {
  const sheet = useOverlay();
  return (
    <>
      <button type="button" className="button button-plain is-danger" onClick={sheet.show}>
        Borrar página
      </button>
      {sheet.open ? (
        <ActionSheet
          title={`¿Borrar ${account.name}?`}
          note="Se borra con todo lo que publicó. No se puede deshacer."
          options={['Borrar la página para siempre']}
          onPick={async () => {
            await deletePage(account.id);
            resetPosts();
            await refreshMe();
            sheet.hide();
            window.setTimeout(() => window.location.replace(hrefFor({ name: 'me' })), 60);
          }}
          onClose={sheet.hide}
        />
      ) : null}
    </>
  );
}

// ---------- Formularios ----------

/** Envía, muestra el error si falla y evita mandar dos veces. */
function useSubmit(send: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await send();
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };
  const foot = (label: string): ReactNode => (
    <>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="button button-primary" disabled={busy}>
        {busy ? 'Guardando…' : label}
      </button>
    </>
  );
  return { onSubmit: (event: FormEvent) => void onSubmit(event), foot, setError };
}

const checkHandle = (handle: string) => {
  if (RESERVED_HANDLE.test(handle)) throw new Error('usuario_reservado');
};

function HandleField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label>
      Usuario
      <input
        value={value}
        onChange={(event) => onChange(event.target.value.toLowerCase().replace(/\s/g, '_'))}
        required
        pattern={HANDLE_PATTERN}
        title="De 3 a 20 letras sin acento, números, punto o guion bajo"
        maxLength={20}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
      />
      <small>
        De 3 a 20: letras sin acento, números, punto o guion bajo. Elígelo bien: es único y no se
        puede cambiar después.
      </small>
    </label>
  );
}

type TextProps = { label: string; value: string; onChange: (value: string) => void };
const NameField = ({ label, value, onChange }: TextProps) => (
  <label>
    {label}
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required
      maxLength={NAME_MAX}
      autoComplete="off"
    />
    <Count value={value} max={NAME_MAX} />
  </label>
);
const BioField = ({ label, value, onChange }: TextProps) => (
  <label>
    {label}
    <textarea
      value={value}
      onChange={(event) => onChange(event.target.value)}
      maxLength={BIO_MAX}
      rows={3}
    />
    <Count value={value} max={BIO_MAX} />
  </label>
);

const CATEGORIES = [
  'Negocio',
  'Comida',
  'Servicios',
  'Colonia o vecinos',
  'Avisos y noticias',
  'Asociación',
  'Escuela',
  'Deporte',
  'Arte y música',
  'Otro',
];
function CategoryField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label>
      Tipo de página
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {CATEGORIES.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
    </label>
  );
}

function NewProfileForm({ name: suggested }: { name: string }) {
  const { place } = useZone();
  const [handle, setHandle] = useState('');
  const [name, setName] = useState(suggested);
  const [bio, setBio] = useState('');
  const { onSubmit, foot } = useSubmit(async () => {
    checkHandle(handle);
    await createProfile({ handle, name: name.trim(), bio: bio.trim() });
    resetPosts();
    await refreshMe();
    window.location.replace(hrefFor({ name: place === 'inside' ? 'home' : 'pioneer' }));
  });
  return (
    <form className="form" onSubmit={onSubmit}>
      <HandleField value={handle} onChange={setHandle} />
      <NameField label="Nombre" value={name} onChange={setName} />
      <BioField label="Sobre ti (opcional)" value={bio} onChange={setBio} />
      {foot('Crear mi perfil')}
    </form>
  );
}

export function NewPageView() {
  const [handle, setHandle] = useState('');
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const { onSubmit, foot } = useSubmit(async () => {
    checkHandle(handle);
    await createPage({ handle, name: name.trim(), bio: bio.trim(), category });
    await refreshMe();
    // Sigue con la foto, la dirección y el teléfono.
    window.location.replace(hrefFor({ name: 'edit', id: handle }));
  });
  return (
    <form className="view form form-view" onSubmit={onSubmit}>
      <p className="muted">
        Una página es para un negocio, una colonia o un proyecto. La manejas desde tu cuenta y nadie
        ve quién está detrás.
      </p>
      <NameField label="Nombre de la página" value={name} onChange={setName} />
      <HandleField value={handle} onChange={setHandle} />
      <CategoryField value={category} onChange={setCategory} />
      <BioField label="De qué se trata (opcional)" value={bio} onChange={setBio} />
      {foot('Crear página')}
    </form>
  );
}

function EditForm({ me, account }: { me: Me; account: Profile }) {
  const page = isPage(account);
  const [name, setName] = useState(account.name);
  const [bio, setBio] = useState(account.bio);
  const [category, setCategory] = useState(account.category ?? CATEGORIES[0]!);
  const [place, setPlace] = useState(account.place ?? '');
  const [point, setPoint] = useState<Point | null>(
    account.lat !== null && account.lng !== null ? { lat: account.lat, lng: account.lng } : null,
  );
  const [phone, setPhone] = useState(account.phone ? formatPhone(account.phone) : '');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const preview = usePreview(photo);

  const { onSubmit, foot, setError } = useSubmit(async () => {
    const digits = cleanPhone(phone);
    if (phone.trim() && digits.length !== 10) throw new Error('telefono');
    const avatar = photo ? await uploadPhoto(me, photo) : undefined;
    let waiting = false;
    try {
      if (avatar) waiting = await checkPhoto(avatar);
      await updateProfile(account.id, {
        name: name.trim(),
        bio: bio.trim(),
        ...(avatar ? { avatar } : {}),
        ...(page
          ? {
              category,
              place: place.trim() || null,
              lat: (place.trim() && point?.lat) || null,
              lng: (place.trim() && point?.lng) || null,
              phone: digits || null,
            }
          : {}),
      });
    } catch (cause) {
      if (avatar) await removePhotos([avatar]);
      throw cause;
    }
    if (page && digits) rememberPhone(me.id, digits);
    // En espera, la foto anterior sigue en uso.
    if (waiting) flash(WAITING);
    else if (avatar && account.avatar) await removePhotos([account.avatar]);
    resetPosts();
    await refreshMe();
    if (page) window.location.replace(hrefFor({ name: 'profile', id: account.handle }));
    else goBack({ name: 'me' });
  });

  return (
    <form className="form" onSubmit={onSubmit}>
      <PhotoInput
        className="avatar-input"
        label="Cambiar foto de perfil"
        square={480}
        onPhoto={setPhoto}
        onError={setError}
      >
        {preview ? (
          <span className={`avatar ${account.kind === 'page' ? 'is-page' : ''}`} style={{ width: 84, height: 84 }}>
            <img src={preview} alt="Tu foto nueva" width={84} height={84} />
          </span>
        ) : (
          <Avatar account={account} size={84} />
        )}
        <span>Cambiar foto</span>
      </PhotoInput>
      <p className="fixed-handle">
        <strong>@{account.handle}</strong>
        <span>El usuario no se puede cambiar.</span>
      </p>
      <NameField label="Nombre" value={name} onChange={setName} />
      {account.verified && account.kind !== 'team' ? (
        <p className="small-muted">
          Puedes cambiar el nombre sin perder el verificado. Malla recibe un aviso para revisarlo.
        </p>
      ) : null}
      <BioField label={page ? 'De qué se trata' : 'Sobre ti (opcional)'} value={bio} onChange={setBio} />
      {page ? (
        <>
          {account.kind === 'page' ? <CategoryField value={category} onChange={setCategory} /> : null}
          <PlaceField
            label="Dirección (opcional)"
            hint="Al tocarla se abre en Google Maps."
            value={place}
            onChange={setPlace}
            point={point}
            onPoint={setPoint}
          />
          <PhoneField
            userId={me.id}
            value={phone}
            onChange={setPhone}
            hint="Pone un botón para que te escriban. Cualquiera podrá verlo en la página."
          />
        </>
      ) : null}
      {foot('Guardar')}
    </form>
  );
}
