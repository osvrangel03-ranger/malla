import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { publish } from '../lib/api';
import type { Me } from '../lib/api';
import { preparePhoto } from '../lib/photo';
import type { Photo } from '../lib/photo';
import { resetPosts } from '../lib/posts';
import { CAPTION_MAX, PLACE_MAX } from '../lib/social';
import { explain } from '../lib/supabase';
import { hrefFor } from '../lib/router';
import { ImageIcon } from '../components/Icons';

export function PublishView({ me }: { me: Me }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [preview, setPreview] = useState('');
  const [caption, setCaption] = useState('');
  const [place, setPlace] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo.blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Permite volver a elegir la misma foto.
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      setPhoto(await preparePhoto(file));
    } catch {
      setError('No se pudo abrir esa foto. Prueba con otra.');
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!photo || busy) return;
    setBusy(true);
    setError('');
    try {
      await publish(me, photo, { caption: caption.trim(), place: place.trim() || null });
      resetPosts();
      window.location.replace(hrefFor({ name: 'me' }));
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };

  return (
    <form className="publish-view" onSubmit={(event) => void handleSubmit(event)}>
      <h1 className="sr-only">Publicar</h1>
      <label className="publish-photo">
        {photo && preview ? (
          <img src={preview} alt="Vista previa de tu foto" width={photo.width} height={photo.height} />
        ) : (
          <span className="post-photo post-photo--empty">
            <span>
              <ImageIcon size={46} />
              Elegir foto
            </span>
          </span>
        )}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={photo ? 'Cambiar foto' : 'Elegir foto'}
          onChange={(event) => void handleFile(event)}
        />
      </label>
      <div className="view form">
        {photo ? <p className="small-muted">Toca la foto para cambiarla.</p> : null}
        <label>
          Texto (opcional)
          <textarea
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            maxLength={CAPTION_MAX}
            rows={3}
          />
        </label>
        <label>
          Lugar (opcional)
          <input
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            maxLength={PLACE_MAX}
            placeholder="Una colonia, una plaza, un negocio"
            autoComplete="off"
          />
          <small>Solo se muestra lo que escribas. Quitamos la ubicación oculta de la foto.</small>
        </label>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="button button-primary" disabled={!photo || busy}>
          {busy ? 'Publicando…' : 'Publicar'}
        </button>
      </div>
    </form>
  );
}
