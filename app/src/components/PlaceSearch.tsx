import { useEffect, useRef, useState } from 'react';
import { usePlaces } from '../lib/places';
import type { Place } from '../lib/places';
import { ChevronLeftIcon, LocateIcon, MapIcon, PinIcon } from './Icons';

type PlaceSearchProps = {
  title: string;
  onPick: (place: Place) => void;
  onLocate: () => void;
  onUseMap: () => void;
  onClose: () => void;
};

/** Pantalla para escribir de dónde sales o a dónde vas. */
export function PlaceSearch({ title, onPick, onLocate, onUseMap, onClose }: PlaceSearchProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const { places: results, searching, offline, hint } = usePlaces(query);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div className="place-search" role="dialog" aria-modal="true" aria-label={title}>
      <form
        className="place-search-bar"
        onSubmit={(event) => {
          event.preventDefault();
          if (results[0]) onPick(results[0]);
        }}
      >
        <button type="button" className="topbar-button" aria-label="Volver" onClick={onClose}>
          <ChevronLeftIcon size={26} />
        </button>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`${title} Calle, colonia, negocio`}
          aria-label={title}
          autoComplete="off"
          enterKeyHint="search"
        />
      </form>
      <ul className="place-list">
        {query.trim() ? null : (
          <>
            <PlaceRow icon={<LocateIcon size={22} />} name="Mi ubicación" onClick={onLocate} />
            <PlaceRow icon={<MapIcon size={22} />} name="Elegir en el mapa" onClick={onUseMap} />
          </>
        )}
        {results.map((place) => (
          <PlaceRow
            key={`${place.name}-${place.point.join()}`}
            icon={<PinIcon size={22} />}
            name={place.name}
            detail={place.detail}
            onClick={() => onPick(place)}
          />
        ))}
      </ul>
      {searching ? (
        <p className="place-empty" role="status">
          Buscando…
        </p>
      ) : offline && results.length ? (
        <p className="place-empty">El buscador en línea no contestó: esto es lo que hay guardado en la app.</p>
      ) : query.trim() && results.length === 0 ? (
        <div className="place-empty">
          <p>
            {hint ??
              'No encontré ese lugar. Prueba con la colonia, una avenida o un negocio cercano.'}
          </p>
          <button type="button" className="button button-outline" onClick={onUseMap}>
            Elegir en el mapa
          </button>
        </div>
      ) : null}
    </div>
  );
}

function PlaceRow({
  icon,
  name,
  detail,
  onClick,
}: {
  icon: React.ReactNode;
  name: string;
  detail?: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button type="button" onClick={onClick}>
        {icon}
        <span>
          <strong>{name}</strong>
          {detail ? <small>{detail}</small> : null}
        </span>
      </button>
    </li>
  );
}
