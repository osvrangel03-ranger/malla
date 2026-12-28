import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { getListings, getProfile, MARKET_PAGE } from '../lib/api';
import type { Listing, MarketQuery } from '../lib/api';
import { CATEGORIES, formatPrice } from '../lib/market';
import { useSession } from '../lib/session';
import { explain, photoUrl } from '../lib/supabase';
import { useOverlay } from '../lib/useOverlay';
import { hrefFor } from '../lib/router';
import { ZONE_NAME } from '../lib/zone';
import { FilterIcon, PinIcon, PlusIcon, SearchIcon } from '../components/Icons';
import { EmptyState, ErrorState, LoadingBlock, Missing } from '../components/ui';

type Filters = { min: string; max: string; sort: NonNullable<MarketQuery['sort']> };
const NO_FILTERS: Filters = { min: '', max: '', sort: 'recent' };
const SAVED = 'guardados';

/** `section`: nada para explorar, "guardados", o "de-usuario" para lo que vende alguien. */
export function MarketplaceView({ section = '' }: { section?: string }) {
  const { me } = useSession();
  const handle = section.startsWith('de-') ? section.slice(3) : null;
  // undefined: todavía se busca a la persona. null: no existe.
  const [seller, setSeller] = useState<string | null | undefined>(handle ? undefined : null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!handle) return;
    getProfile(handle)
      .then((account) => setSeller(account?.id ?? null))
      .catch((cause: unknown) => setError(explain(cause)));
  }, [handle]);

  const tab = (label: string, id: string | undefined, active: boolean) => (
    <a
      className={active ? 'is-active' : ''}
      aria-current={active ? 'page' : undefined}
      href={hrefFor({ name: 'marketplace', id })}
    >
      {label}
    </a>
  );
  const isMine = handle !== null && handle === me?.handle;

  return (
    <div className="market">
      <h1 className="sr-only">Marketplace</h1>
      <nav className="tabs" aria-label="Marketplace">
        {tab('Explorar', undefined, section === '')}
        {handle && !isMine ? tab(`De @${handle}`, section, true) : null}
        {me ? tab('Guardados', SAVED, section === SAVED) : null}
        {me ? tab('Lo que vendo', `de-${me.handle}`, isMine) : null}
      </nav>
      {error ? (
        <div className="view">
          <ErrorState message={error} />
        </div>
      ) : handle && seller === undefined ? (
        <div className="view">
          <LoadingBlock />
        </div>
      ) : handle && seller === null ? (
        <Missing />
      ) : (
        <Listings
          fixed={seller ? { by_seller: seller } : section === SAVED ? { only_saved: true } : {}}
          browsing={section === ''}
          empty={
            isMine
              ? 'Todavía no vendes nada.'
              : section === SAVED
                ? 'Lo que guardes aparece aquí.'
                : 'Todavía no hay artículos aquí.'
          }
        />
      )}
      <a className="fab" href={hrefFor({ name: 'sell' })}>
        <PlusIcon size={22} />
        Vender
      </a>
    </div>
  );
}

type ListingsProps = { fixed: MarketQuery; browsing: boolean; empty: string };

function Listings({ fixed, browsing, empty }: ListingsProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [items, setItems] = useState<Listing[]>([]);
  const [status, setStatus] = useState<'loading' | 'more' | 'done' | 'error'>('loading');
  const [error, setError] = useState('');
  const sheet = useOverlay();
  const asked = useRef(0);

  const query: MarketQuery = {
    ...fixed,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(category ? { in_category: category } : {}),
    ...(filters.min ? { min_price: Number(filters.min) } : {}),
    ...(filters.max ? { max_price: Number(filters.max) } : {}),
    sort: filters.sort,
  };
  const key = JSON.stringify(query);

  const load = useCallback(
    async (shown: Listing[]) => {
      const turn = ++asked.current;
      setStatus('loading');
      try {
        const found = await getListings(JSON.parse(key) as MarketQuery, shown.length);
        // Si ya se pidió otra búsqueda, esta respuesta llegó tarde.
        if (turn !== asked.current) return;
        const known = new Set(shown.map((item) => item.id));
        setItems([...shown, ...found.filter((item) => !known.has(item.id))]);
        setStatus(found.length < MARKET_PAGE ? 'done' : 'more');
      } catch (cause) {
        if (turn !== asked.current) return;
        setError(explain(cause));
        setStatus('error');
      }
    },
    [key],
  );
  useEffect(() => {
    const timer = window.setTimeout(() => void load([]), 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const filtered = Boolean(filters.min || filters.max || filters.sort !== 'recent');

  return (
    <>
      {browsing ? (
        <div className="market-tools">
          <div className="market-search">
            <div className="search-shell">
              <SearchIcon size={20} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar en Marketplace"
                aria-label="Buscar en Marketplace"
                autoComplete="off"
                enterKeyHint="search"
              />
            </div>
            <button
              type="button"
              className={`icon-button ${filtered ? 'is-active' : ''}`}
              aria-label={filtered ? 'Filtros activos' : 'Filtros'}
              onClick={sheet.show}
            >
              <FilterIcon size={24} />
            </button>
          </div>
          <div className="chips" role="group" aria-label="Categorías">
            {[['', 'Todo'], ...Object.entries(CATEGORIES)].map(([id, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={category === id}
                onClick={() => setCategory(id!)}
              >
                {name}
              </button>
            ))}
          </div>
          <p className="market-zone">
            <PinIcon size={16} />
            {ZONE_NAME}
          </p>
        </div>
      ) : null}

      {items.length ? (
        <ul className="market-grid" aria-busy={status === 'loading'}>
          {items.map((item) => (
            <li key={item.id}>
              <a href={hrefFor({ name: 'listing', id: item.id })}>
                <span className="market-photo">
                  <img
                    src={photoUrl(item.images[0]!)}
                    crossOrigin="anonymous"
                    alt=""
                    loading="lazy"
                  />
                  {item.sold ? <b>Vendido</b> : null}
                </span>
                <strong>{formatPrice(item.price)}</strong>
                <span>{item.title}</span>
                <small>{item.place}</small>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="view market-end">
        {status === 'error' ? (
          <ErrorState message={error} onRetry={() => void load(items)} />
        ) : status === 'loading' ? (
          items.length ? null : (
            <LoadingBlock lines={3} />
          )
        ) : items.length === 0 ? (
          <EmptyState
            title={search || category || filtered ? 'No encontré nada así' : empty}
            text={
              search || category || filtered
                ? 'Prueba con otra palabra o quita los filtros.'
                : 'Los artículos son de gente de tu zona.'
            }
          />
        ) : status === 'more' ? (
          <button
            type="button"
            className="button button-outline button-wide"
            onClick={() => void load(items)}
          >
            Ver más
          </button>
        ) : null}
      </div>

      {sheet.open ? (
        <FilterSheet
          initial={filters}
          onApply={(next) => {
            setFilters(next);
            sheet.hide();
          }}
          onClose={sheet.hide}
        />
      ) : null}
    </>
  );
}

type FilterSheetProps = {
  initial: Filters;
  onApply: (filters: Filters) => void;
  onClose: () => void;
};

function FilterSheet({ initial, onApply, onClose }: FilterSheetProps) {
  const [draft, setDraft] = useState(initial);
  const price = (field: 'min' | 'max', label: string) => (
    <label>
      {label}
      <input
        inputMode="numeric"
        value={draft[field]}
        onChange={(event) =>
          setDraft({ ...draft, [field]: event.target.value.replace(/\D/g, '').slice(0, 8) })
        }
        placeholder="$"
      />
    </label>
  );
  return (
    <div className="sheet-layer">
      <button type="button" className="drawer-scrim" aria-label="Cerrar filtros" onClick={onClose} />
      <form
        className="sheet form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filters-title"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          onApply(draft);
        }}
      >
        <h2 id="filters-title">Filtros</h2>
        <div className="form-row">
          {price('min', 'Precio desde')}
          {price('max', 'Precio hasta')}
        </div>
        <label>
          Ordenar por
          <select
            value={draft.sort}
            onChange={(event) =>
              setDraft({ ...draft, sort: event.target.value as Filters['sort'] })
            }
          >
            <option value="recent">Lo más nuevo</option>
            <option value="cheap">Precio: menor a mayor</option>
            <option value="expensive">Precio: mayor a menor</option>
          </select>
        </label>
        <button type="submit" className="button button-primary">
          Ver resultados
        </button>
        <button type="button" className="button button-outline" onClick={() => onApply(NO_FILTERS)}>
          Quitar filtros
        </button>
      </form>
    </div>
  );
}
