import { useMemo, useRef, useState } from 'react';
import { loadPlaces, searchPlaces } from '../lib/places';
import type { Point } from '../lib/social';
import { PLACE_MAX } from '../lib/social';
import { useLocate } from '../lib/useLocate';
import { LocateIcon, PinIcon } from './Icons';

type PlaceFieldProps = {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  /** Si se pasan, se puede marcar el punto exacto para Google Maps. */
  point?: Point | null;
  onPoint?: (point: Point | null) => void;
};

/** Lugar escrito, con sugerencias de la zona que ya vienen en el teléfono. */
export function PlaceField({ label, hint, value, onChange, required, point, onPoint }: PlaceFieldProps) {
  const [entries, setEntries] = useState<Awaited<ReturnType<typeof loadPlaces>>>([]);
  const [open, setOpen] = useState(false);
  // El punto de una sugerencia deja de valer si se cambia el texto.
  const fromList = useRef(false);
  const { locate, locating, message } = useLocate();
  const results = useMemo(
    () => (open ? searchPlaces(entries, value).slice(0, 4) : []),
    [entries, open, value],
  );

  return (
    <div className="place-field">
      <label>
        {label}
        <input
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
            if (fromList.current || !event.target.value.trim()) onPoint?.(null);
            fromList.current = false;
          }}
          onFocus={() => void loadPlaces().then(setEntries).catch(() => {})}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          maxLength={PLACE_MAX}
          required={required}
          placeholder="Una colonia, una plaza, un negocio"
          autoComplete="off"
        />
        {hint ? <small>{hint}</small> : null}
      </label>
      {results.length ? (
        <ul className="place-options">
          {results.map((place) => (
            <li key={`${place.name}-${place.point.join()}`}>
              <button
                type="button"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(place.name.slice(0, PLACE_MAX));
                  const [lat, lng] = place.point;
                  onPoint?.({ lat, lng });
                  fromList.current = true;
                  setOpen(false);
                }}
              >
                <PinIcon size={18} />
                <span>
                  {place.name}
                  {place.detail ? <small>{place.detail}</small> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {onPoint && value.trim() ? (
        point ? (
          <p className="place-point">
            <PinIcon size={18} />
            <span>Punto exacto marcado. Cualquiera podrá verlo en Google Maps.</span>
            <button type="button" onClick={() => onPoint(null)}>
              Quitar
            </button>
          </p>
        ) : (
          <>
            <button
              type="button"
              className="button button-outline"
              disabled={locating}
              onClick={() =>
                locate(([lat, lng]) => {
                  fromList.current = false;
                  onPoint({ lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) });
                })
              }
            >
              <LocateIcon size={19} />
              {locating ? 'Buscando…' : 'Marcar el punto donde estoy'}
            </button>
            <small>Úsalo para un negocio o un lugar público, no para tu casa.</small>
            {message ? <small role="status">{message.replace(/ Escribe.*$/, '')}</small> : null}
          </>
        )
      ) : null}
    </div>
  );
}
