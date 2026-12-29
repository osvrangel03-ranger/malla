import { useState } from 'react';
import type { FormEvent } from 'react';
import { Count } from '../components/Count';
import { publishStory } from '../lib/api';
import { refreshRings } from '../lib/socialState';
import type { Me } from '../lib/api';
import type { Photo } from '../lib/photo';
import { STORY_MAX } from '../lib/social';
import { useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { hrefFor } from '../lib/router';
import { IdentityField, pickIdentity } from '../components/IdentityField';
import { StoryIcon } from '../components/Icons';
import { PhotoInput, usePreview } from '../components/PhotoInput';

export function NewStoryView({ me, handle }: { me: Me; handle?: string }) {
  const { pages } = useSession();
  const [author, setAuthor] = useState(() => pickIdentity(me, pages, handle));
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preview = usePreview(photo);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!photo || busy) return;
    setBusy(true);
    setError('');
    try {
      const waiting = await publishStory(me, photo, author, text.trim());
      void refreshRings();
      const { handle: owner } = pages.find((item) => item.id === author) ?? me;
      window.location.replace(hrefFor(waiting ? { name: 'home' } : { name: 'story', id: owner }));
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };

  return (
    <form className="view form" onSubmit={(event) => void handleSubmit(event)}>
      <h1 className="sr-only">Nueva historia</h1>
      <PhotoInput
        className="story-photo"
        label={photo ? 'Cambiar foto' : 'Elegir foto'}
        onPhoto={setPhoto}
        onError={setError}
      >
        {preview ? (
          <>
            <img src={preview} alt="Vista previa de tu historia" />
            {text.trim() ? <span className="story-photo-text">{text}</span> : null}
          </>
        ) : (
          <span className="story-photo-empty">
            <StoryIcon size={46} />
            Elegir foto
          </span>
        )}
      </PhotoInput>
      <IdentityField me={me} value={author} onChange={setAuthor} />
      <label>
        Texto (opcional)
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={STORY_MAX}
          autoComplete="off"
        />
        <Count value={text} max={STORY_MAX} />
        <small>Se ve durante 24 horas y luego se borra sola.</small>
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="button button-primary" disabled={!photo || busy}>
        {busy ? 'Subiendo…' : 'Subir historia'}
      </button>
    </form>
  );
}
