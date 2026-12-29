import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Count } from '../components/Count';
import { createListing, getListing, updateListing } from '../lib/api';
import type { Listing, ListingDraft, Me } from '../lib/api';
import { cleanPhone, formatPhone } from '../lib/format';
import { rememberPhone, savedPhones } from '../lib/phones';
import { CATEGORIES, CONDITIONS, MAX_PHOTOS } from '../lib/market';
import type { Photo } from '../lib/photo';
import { useSession } from '../lib/session';
import { explain, photoUrl } from '../lib/supabase';
import { goBack, hrefFor } from '../lib/router';
import { IdentityField } from '../components/IdentityField';
import { CloseIcon, ImageIcon } from '../components/Icons';
import { PhotoInput, usePreview } from '../components/PhotoInput';
import { PhoneField } from '../components/PhoneField';
import { PlaceField } from '../components/PlaceField';
import { ErrorState, LoadingBlock, Missing } from '../components/ui';

export function EditListingView({ me, id }: { me: Me; id: string }) {
  const [item, setItem] = useState<Listing | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    getListing(id)
      .then(setItem)
      .catch((cause: unknown) => setError(explain(cause)));
  }, [id]);
  if (item?.mine) return <SellView me={me} item={item} />;
  if (item !== undefined) return <Missing />;
  return <div className="view">{error ? <ErrorState message={error} /> : <LoadingBlock />}</div>;
}

/** Con `item` edita un artículo; las fotos ya publicadas no se cambian. */
export function SellView({ me, item }: { me: Me; item?: Listing }) {
  const { pages } = useSession();
  const [seller, setSeller] = useState(me.id);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [title, setTitle] = useState(item?.title ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [category, setCategory] = useState(item?.category ?? '');
  const [condition, setCondition] = useState(item?.condition ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [place, setPlace] = useState(item?.place ?? '');
  const [phone, setPhone] = useState(() =>
    // Al vender se propone el último que usó.
    formatPhone((item ? item.phone : savedPhones(me.id)[0]) ?? ''),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const digits = cleanPhone(phone);
    if (!item && !photos.length) return setError('Agrega al menos una foto.');
    if (digits.length !== 10) return setError('El WhatsApp debe tener 10 dígitos.');
    setBusy(true);
    setError('');
    const draft: ListingDraft = {
      title: title.trim(),
      price: Number(price),
      category,
      condition: condition || null,
      description: description.trim(),
      place: place.trim(),
      phone: digits,
    };
    try {
      if (item) {
        await updateListing(item.id, draft);
        rememberPhone(me.id, digits);
        goBack({ name: 'listing', id: item.id });
      } else {
        await createListing(me, photos, seller, draft);
        rememberPhone(me.id, digits);
        const { handle } = pages.find((page) => page.id === seller) ?? me;
        window.location.replace(hrefFor({ name: 'marketplace', id: `de-${handle}` }));
      }
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };

  return (
    <form className="view form form-view" onSubmit={(event) => void handleSubmit(event)}>
      <h1 className="sr-only">{item ? 'Editar artículo' : 'Vender un artículo'}</h1>
      {item ? (
        <ul className="photo-row">
          {item.images.map((image) => (
            <li key={image}>
              <img src={photoUrl(image)} crossOrigin="anonymous" alt="" />
            </li>
          ))}
        </ul>
      ) : (
        <div>
          <ul className="photo-row">
            {photos.map((photo, position) => (
              <PhotoThumb
                key={position}
                photo={photo}
                position={position}
                onRemove={() => setPhotos(photos.filter((other) => other !== photo))}
              />
            ))}
            {photos.length < MAX_PHOTOS ? (
              <li>
                <PhotoInput
                  className="photo-add"
                  label="Agregar foto"
                  onPhoto={(photo) => setPhotos((list) => [...list, photo].slice(0, MAX_PHOTOS))}
                  onError={setError}
                >
                  <ImageIcon size={30} />
                  <span>
                    Fotos {photos.length}/{MAX_PHOTOS}
                  </span>
                </PhotoInput>
              </li>
            ) : null}
          </ul>
          <p className="small-muted">La primera es la portada.</p>
        </div>
      )}
      {item ? null : <IdentityField me={me} value={seller} onChange={setSeller} label="Vender como" />}
      <label>
        Título
        <input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          minLength={3}
          maxLength={80}
          autoComplete="off"
        />
      </label>
      <label>
        Precio en pesos
        <input
          inputMode="numeric"
          value={price}
          onChange={(event) => setPrice(event.target.value.replace(/\D/g, '').slice(0, 8))}
          required
          autoComplete="off"
        />
        <small>Escribe 0 si lo regalas.</small>
      </label>
      <label>
        Categoría
        <select value={category} onChange={(event) => setCategory(event.target.value)} required>
          <option value="" disabled>
            Elige una
          </option>
          {Object.entries(CATEGORIES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Estado (opcional)
        <select value={condition} onChange={(event) => setCondition(event.target.value)}>
          <option value="">No aplica</option>
          {Object.entries(CONDITIONS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Descripción (opcional)
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={1000}
          rows={4}
        />
        <Count value={description} max={1000} />
      </label>
      <PlaceField
        label="Colonia o ciudad"
        hint="Se ve en el artículo. No pongas tu dirección."
        value={place}
        onChange={setPlace}
        required
      />
      <PhoneField
        userId={me.id}
        value={phone}
        onChange={setPhone}
        hint="Aquí te escriben los interesados. Solo lo ve quien tiene cuenta."
        required
      />
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="button button-primary" disabled={busy}>
        {busy ? 'Guardando…' : item ? 'Guardar' : 'Publicar artículo'}
      </button>
    </form>
  );
}

type PhotoThumbProps = { photo: Photo; position: number; onRemove: () => void };

function PhotoThumb({ photo, position, onRemove }: PhotoThumbProps) {
  const preview = usePreview(photo);
  return (
    <li>
      {preview ? <img src={preview} alt={`Foto ${position + 1}`} /> : null}
      <button type="button" aria-label={`Quitar foto ${position + 1}`} onClick={onRemove}>
        <CloseIcon size={16} />
      </button>
    </li>
  );
}
