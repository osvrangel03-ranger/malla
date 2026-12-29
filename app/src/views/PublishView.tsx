import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Count } from '../components/Count';
import { getGroup, publish } from '../lib/api';
import type { Me } from '../lib/api';
import type { Photo } from '../lib/photo';
import { resetPosts } from '../lib/posts';
import type { Group, Point } from '../lib/social';
import { CAPTION_MAX } from '../lib/social';
import { useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { hrefFor } from '../lib/router';
import { IdentityField, pickIdentity } from '../components/IdentityField';
import { ImageIcon } from '../components/Icons';
import { PhotoInput, usePreview } from '../components/PhotoInput';
import { PlaceField } from '../components/PlaceField';
import { LoadingBlock, Missing } from '../components/ui';

const IN_GROUP = 'grupo-';
export const publishInGroup = (id: string) => hrefFor({ name: 'publish', id: `${IN_GROUP}${id}` });

/** `target` es el usuario de una de mis páginas o "grupo-" y el grupo donde se publica. */
export function PublishView({ me, target = '' }: { me: Me; target?: string }) {
  const { pages } = useSession();
  const groupId = target.startsWith(IN_GROUP) ? target.slice(IN_GROUP.length) : null;
  const [group, setGroup] = useState<Group | null | undefined>(groupId ? undefined : null);
  const [author, setAuthor] = useState(() => pickIdentity(me, pages, target));
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [caption, setCaption] = useState('');
  const [place, setPlace] = useState('');
  const [point, setPoint] = useState<Point | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preview = usePreview(photo);

  useEffect(() => {
    if (!groupId) return;
    getGroup(groupId)
      .then(setGroup)
      .catch((cause: unknown) => setError(explain(cause)));
  }, [groupId]);

  if (groupId && !group) {
    return group === null ? (
      <Missing />
    ) : (
      <div className="view">{error ? <p className="form-error">{error}</p> : <LoadingBlock />}</div>
    );
  }

  const ready = Boolean(photo) || (group !== null && caption.trim() !== '');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      await publish(me, photo, {
        author_id: group ? me.id : author,
        group_id: groupId,
        caption: caption.trim(),
        place: place.trim() || null,
        point: place.trim() ? point : null,
      });
      resetPosts();
      const page = pages.find((item) => item.id === author);
      window.location.replace(
        hrefFor(
          groupId
            ? { name: 'group', id: groupId }
            : page
              ? { name: 'profile', id: page.handle }
              : { name: 'me' },
        ),
      );
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };

  return (
    <form className="publish-view" onSubmit={(event) => void handleSubmit(event)}>
      <h1 className="sr-only">Publicar</h1>
      <PhotoInput
        className="publish-photo"
        label={photo ? 'Cambiar foto' : 'Elegir foto'}
        onPhoto={setPhoto}
        onError={setError}
      >
        {photo && preview ? (
          <img src={preview} alt="Vista previa de tu foto" width={photo.width} height={photo.height} />
        ) : (
          <span className={`post-photo post-photo--empty ${group ? 'is-short' : ''}`}>
            <span>
              <ImageIcon size={46} />
              {group ? 'Agregar foto (opcional)' : 'Elegir foto'}
            </span>
          </span>
        )}
      </PhotoInput>
      <div className="view form">
        {group ? (
          <p className="small-muted">Se publica en el grupo {group.name}.</p>
        ) : (
          <IdentityField me={me} value={author} onChange={setAuthor} />
        )}
        <label>
          {group ? 'Texto' : 'Texto (opcional)'}
          <textarea
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            maxLength={CAPTION_MAX}
            rows={3}
          />
          <Count value={caption} max={CAPTION_MAX} />
        </label>
        <PlaceField
          label="Lugar (opcional)"
          hint="Al tocarlo se abre en Google Maps. Quitamos la ubicación oculta de la foto."
          value={place}
          onChange={setPlace}
          point={point}
          onPoint={setPoint}
        />
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="button button-primary" disabled={!ready || busy}>
          {busy ? 'Publicando…' : 'Publicar'}
        </button>
      </div>
    </form>
  );
}
