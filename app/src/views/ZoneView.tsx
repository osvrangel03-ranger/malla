import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { claimCity, getMyCity } from '../lib/api';
import type { City, Me } from '../lib/api';
import { useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { hrefFor } from '../lib/router';
import { checkZone, setZone, useZone, ZONE_NAME } from '../lib/zone';
import { LocateIcon, PinIcon } from '../components/Icons';
import { ErrorState, LoadingBlock } from '../components/ui';

/** Lo primero que se ve al instalar Malla, y lo que ve quien está fuera de la zona. */
export function ZoneGate() {
  const { place, checking, error } = useZone();
  const outside = place === 'outside';

  return (
    <div className="gate">
      <img src="/feed/historia-playa.webp" alt="" />
      <div className="gate-body">
        <span className="brand">
          <span className="brand-name">malla</span>
          <span className="brand-dot" aria-hidden="true" />
        </span>
        {outside ? (
          <>
            <h1>Lo siento, Malla todavía no existe en tu zona</h1>
            <p>¿Quieres ser pionero? La primera persona de cada ciudad ayuda a abrirla.</p>
            <a className="button button-light" href={hrefFor({ name: 'pioneer' })}>
              Quiero ser pionero
            </a>
            <button
              type="button"
              className="button button-ghost"
              disabled={checking}
              onClick={checkZone}
            >
              {checking ? 'Buscando…' : 'Volver a revisar mi ubicación'}
            </button>
          </>
        ) : (
          <>
            <h1>Lo que pasa cerca de ti</h1>
            <p>
              Malla funciona por zona. Tu ubicación nos dice si ya estamos en la tuya. Se revisa en tu
              teléfono: no la guardamos ni la enviamos.
            </p>
            <button
              type="button"
              className="button button-light"
              disabled={checking}
              onClick={checkZone}
            >
              <LocateIcon size={20} />
              {checking ? 'Buscando…' : 'Usar mi ubicación'}
            </button>
          </>
        )}
        {error ? (
          <div className="gate-help" role="alert">
            <p>{error}</p>
            <p>También puedes decirnos dónde estás:</p>
            <button type="button" className="button button-ghost" onClick={() => setZone('inside')}>
              En Tampico, Madero o Altamira
            </button>
            {outside ? null : (
              <button type="button" className="button button-ghost" onClick={() => setZone('outside')}>
                En otra ciudad
              </button>
            )}
          </div>
        ) : null}
        <a className="gate-link" href={hrefFor({ name: 'rules' })}>
          Reglas y privacidad
        </a>
      </div>
    </div>
  );
}

export function ZoneView() {
  const { checking, error } = useZone();
  return (
    <div className="view">
      <section className="soon-section zone-card">
        <PinIcon size={26} />
        <h1>Tu zona</h1>
        <p className="zone-name">{ZONE_NAME}</p>
        <p>
          Las tres ciudades están pegadas, así que en Malla son una sola zona: las publicaciones, las
          rutas, los grupos y el Marketplace son de aquí.
        </p>
        <button
          type="button"
          className="button button-outline button-wide"
          disabled={checking}
          onClick={checkZone}
        >
          <LocateIcon size={20} />
          {checking ? 'Buscando…' : 'Revisar mi ubicación'}
        </button>
        {error ? <p className="form-error">{error}</p> : null}
      </section>
      <section className="soon-section">
        <h2>¿Vives en otra ciudad?</h2>
        <p>Ayúdanos a abrir Malla ahí. Tú conoces sus colonias y sus rutas mejor que nadie.</p>
        <a className="button button-primary button-wide" href={hrefFor({ name: 'pioneer' })}>
          Ser pionero
        </a>
      </section>
    </div>
  );
}

const STATES = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua',
  'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero',
  'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla',
  'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas',
  'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas', 'Otro país',
];

export function PioneerView() {
  const { me, status } = useSession();
  return (
    <div className="view form-view">
      <h1>Abre Malla en tu ciudad</h1>
      <p className="muted">
        Cada ciudad empieza con una persona. Nos cuentas cómo son sus colonias y su transporte, si está
        pegada a otra ciudad, y la armamos contigo por el buzón.
      </p>
      {me ? (
        <PioneerForm me={me} />
      ) : status === 'loading' ? (
        <LoadingBlock lines={2} />
      ) : (
        <>
          <p>Necesitas una cuenta para que podamos contestarte.</p>
          <a className="button button-primary" href={hrefFor({ name: 'login' })}>
            Entrar con Google
          </a>
        </>
      )}
    </div>
  );
}

function PioneerForm({ me }: { me: Me }) {
  const [saved, setSaved] = useState<City | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [city, setCity] = useState('');
  const [state, setState] = useState('Tamaulipas');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyCity()
      .then(setSaved)
      .catch((cause: unknown) => setError(explain(cause)));
  }, [me.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await claimCity(city.trim(), state);
      setSaved(await getMyCity());
      setEditing(false);
    } catch (cause) {
      setError(explain(cause));
    }
    setBusy(false);
  };

  if (saved === undefined) return error ? <ErrorState message={error} /> : <LoadingBlock lines={2} />;
  if (saved && !editing) {
    return (
      <>
        <section className="soon-section pioneer-card" role="status">
          <strong>
            {saved.turn === 1
              ? `Eres la primera persona de ${saved.city}`
              : `Ya son ${saved.turn} personas en ${saved.city}`}
          </strong>
          <p>
            {saved.turn === 1
              ? 'Ya le avisamos a Malla que hay un pionero ahí. Sigue la conversación en el buzón.'
              : 'Entre más sean, más pronto abre. Cuéntanos tus ideas en el buzón.'}
          </p>
        </section>
        <a className="button button-primary" href={hrefFor({ name: 'inbox' })}>
          Escribir a Malla
        </a>
        <button
          type="button"
          className="button button-plain"
          onClick={() => {
            setCity(saved.city);
            setState(saved.state);
            setEditing(true);
          }}
        >
          Cambiar ciudad
        </button>
      </>
    );
  }
  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)}>
      <label>
        Tu ciudad
        <input
          value={city}
          onChange={(event) => setCity(event.target.value)}
          required
          minLength={2}
          maxLength={60}
          placeholder="Ciudad Victoria"
          autoComplete="off"
        />
      </label>
      <label>
        Estado
        <select value={state} onChange={(event) => setState(event.target.value)}>
          {STATES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="button button-primary" disabled={busy}>
        {busy ? 'Enviando…' : 'Ser pionero'}
      </button>
    </form>
  );
}
