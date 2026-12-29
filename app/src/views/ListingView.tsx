import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteListing, getListing, setSaved, updateListing } from '../lib/api';
import type { Listing } from '../lib/api';
import { formatAgo } from '../lib/format';
import { CATEGORIES, CONDITIONS, formatPrice } from '../lib/market';
import { requireMe, useSession } from '../lib/session';
import { explain, photoUrl } from '../lib/supabase';
import { whatsappUrl } from '../lib/phones';
import { goBack, hrefFor } from '../lib/router';
import { share } from '../lib/share';
import { mapsUrl } from '../lib/zone';
import { Avatar, Verified } from '../components/Avatar';
import { Comments } from '../components/Comments';
import { BookmarkIcon, ChevronRightIcon, PinIcon, ShareIcon, WhatsAppIcon } from '../components/Icons';
import { MoreMenu } from '../components/MoreMenu';
import { ErrorState, LoadingBlock, Missing } from '../components/ui';

export function ListingView({ id }: { id: string }) {
  const { me } = useSession();
  const meId = me?.id;
  const [item, setItem] = useState<Listing | null | undefined>(undefined);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setItem(await getListing(id));
    } catch (cause) {
      setError(explain(cause));
    }
  }, [id, meId]);
  useEffect(() => void load(), [load]);

  if (item) return <OpenListing item={item} onChange={setItem} />;
  if (item === null) return <Missing />;
  return (
    <div className="view">
      {error ? <ErrorState message={error} onRetry={() => void load()} /> : <LoadingBlock lines={4} />}
    </div>
  );
}

function OpenListing({ item, onChange }: { item: Listing; onChange: (item: Listing) => void }) {
  const { me } = useSession();
  const [error, setError] = useState('');
  const [shown, setShown] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const seller = {
    id: item.seller_id,
    handle: item.handle,
    name: item.name,
    kind: item.kind,
    avatar: item.avatar,
    verified: item.verified,
  };

  const save = async () => {
    if (!requireMe()) return;
    const saved = !item.saved;
    onChange({ ...item, saved });
    try {
      await setSaved(item.id, saved);
    } catch (cause) {
      onChange(item);
      setError(explain(cause));
    }
  };
  const markSold = async () => {
    try {
      await updateListing(item.id, { sold: !item.sold });
      onChange({ ...item, sold: !item.sold });
    } catch (cause) {
      setError(explain(cause));
    }
  };

  const hello = `Hola, vi "${item.title}" en Malla. ¿Sigue disponible?`;

  return (
    <div className="post-view listing">
      <div className="listing-photos">
        <div
          className="listing-strip"
          tabIndex={item.images.length > 1 ? 0 : undefined}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget;
            setShown(Math.round(scrollLeft / clientWidth));
          }}
        >
          {item.images.map((image, position) => (
            <img
              key={image}
              src={photoUrl(image)}
              crossOrigin="anonymous"
              alt={`${item.title}, foto ${position + 1}`}
              loading={position ? 'lazy' : 'eager'}
            />
          ))}
        </div>
        {item.images.length > 1 ? (
          <span className="listing-count">
            {shown + 1} de {item.images.length}
          </span>
        ) : null}
        {item.sold ? <b className="listing-sold">Vendido</b> : null}
      </div>

      <div className="post-body">
        <div className="listing-title">
          <div>
            <h1>{item.title}</h1>
            <p className="listing-price">{formatPrice(item.price)}</p>
          </div>
          <MoreMenu
            what="el artículo"
            report={item.mine ? null : { listing_id: item.id }}
            actions={[
              item.mine && {
                label: 'Editar artículo',
                run: () => {
                  window.location.hash = hrefFor({ name: 'editListing', id: item.id });
                },
              },
              item.can_delete && {
                label: 'Borrar artículo',
                confirm: {
                  title: '¿Borrar este artículo?',
                  note: 'Se borran también sus fotos y preguntas. No se puede deshacer.',
                },
                run: async () => {
                  await deleteListing(item.id, item.images);
                  window.setTimeout(() => goBack({ name: 'marketplace' }), 60);
                },
              },
            ]}
          />
        </div>
        <p className="muted">
          {[CATEGORIES[item.category], item.condition && CONDITIONS[item.condition], formatAgo(item.created_at)]
            .filter(Boolean)
            .join(' · ')}
        </p>

        <div className="listing-actions">
          {item.mine ? (
            <button type="button" className="button button-primary" onClick={() => void markSold()}>
              {item.sold ? 'Volver a poner en venta' : 'Marcar como vendido'}
            </button>
          ) : item.phone && !item.sold ? (
            <a
              className="button button-primary"
              href={whatsappUrl(item.phone, hello)}
              target="_blank"
              rel="noreferrer"
            >
              <WhatsAppIcon size={21} />
              Enviar mensaje
            </a>
          ) : item.has_phone && !me && !item.sold ? (
            <a className="button button-primary" href={hrefFor({ name: 'login' })}>
              Entra para ver el contacto
            </a>
          ) : (
            <button
              type="button"
              className="button button-primary"
              onClick={() => (requireMe() ? inputRef.current?.focus() : undefined)}
            >
              Preguntar
            </button>
          )}
          <button
            type="button"
            className={`icon-button ${item.saved ? 'is-active' : ''}`}
            aria-pressed={item.saved}
            aria-label="Guardar"
            onClick={() => void save()}
          >
            <BookmarkIcon size={24} filled={item.saved} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Compartir"
            onClick={() =>
              void share(
                `${item.title} — ${formatPrice(item.price)} en Malla`,
                hrefFor({ name: 'listing', id: item.id }),
              )
            }
          >
            <ShareIcon size={23} />
          </button>
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        {item.description ? <p className="listing-text">{item.description}</p> : null}
        <a className="post-place" href={mapsUrl(item.place)} target="_blank" rel="noreferrer">
          <PinIcon size={19} />
          <span>{item.place}</span>
        </a>
      </div>

      <a className="listing-seller" href={hrefFor({ name: 'profile', id: item.handle })}>
        <Avatar account={seller} size={44} />
        <span>
          <strong>
            {item.name} <Verified account={seller} />
          </strong>
          <small>En Malla desde {formatMonth(item.seller_since)}</small>
        </span>
        <ChevronRightIcon size={18} />
      </a>
      {item.mine ? null : (
        <p className="listing-care">
          Reúnete en un lugar público, revisa el artículo y no mandes dinero por adelantado. Malla no
          cobra ni participa en la venta.
        </p>
      )}
      <Comments
        target={{ listing_id: item.id }}
        title="Preguntas"
        empty="Todavía no hay preguntas."
        placeholder="Escribe una pregunta"
        owner={seller}
        mine={item.mine}
        inputRef={inputRef}
      />
    </div>
  );
}

const formatMonth = (iso: string) =>
  new Date(iso).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
