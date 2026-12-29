import { useEffect, useMemo, useRef, useState } from 'react';
import type { RouteIndexEntry } from '../types';
import { routeColor } from '../lib/colors';
import { hrefFor } from '../lib/router';
import { findRoutes } from '../lib/routeSearch';
import { useSaved } from '../lib/saved';
import { CloseIcon, PushpinIcon, SearchIcon } from './Icons';

const HOLD_MS = 480;
/** Si el dedo se mueve más que esto, está desplazando la lista. */
const MOVE_PX = 10;

type RoutesDrawerProps = {
  routes: RouteIndexEntry[];
  activeId: string | null;
  onPick: (id: string) => void;
  onClose: () => void;
};

/** Menú de la derecha con todas las rutas. Tocar la traza; dejarla presionada la fija. */
export function RoutesDrawer({ routes, activeId, onPick, onClose }: RoutesDrawerProps) {
  const { ids: pinned, toggle } = useSaved();
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const hold = useRef({ timer: 0, x: 0, y: 0, done: false });

  useEffect(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(hold.current.timer);
    };
  }, [onClose]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const shown = useMemo(() => {
    const found = query.trim() ? findRoutes(routes, query) : routes;
    const isPinned = (route: RouteIndexEntry) => pinned.includes(route.id);
    return [...found.filter(isPinned), ...found.filter((route) => !isPinned(route))];
  }, [routes, query, pinned]);

  const togglePin = (route: RouteIndexEntry) => {
    toggle(route.id);
    navigator.vibrate?.(25);
    setNotice(
      pinned.includes(route.id)
        ? `Ruta ${route.shortName} ya no está fijada`
        : `Ruta ${route.shortName} fijada arriba`,
    );
  };
  const cancelHold = () => window.clearTimeout(hold.current.timer);

  return (
    <div className="drawer-layer drawer-layer--right">
      <button type="button" className="drawer-scrim" aria-label="Cerrar rutas" onClick={onClose} />
      <aside
        id="routes-menu"
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="routes-title"
      >
        <div className="drawer-head">
          <h2 id="routes-title">Rutas</h2>
          <button
            ref={closeRef}
            type="button"
            className="drawer-close"
            aria-label="Cerrar rutas"
            onClick={onClose}
          >
            <CloseIcon size={22} />
          </button>
        </div>
        <div className="routes-search">
          <label className="search-shell">
            <SearchIcon size={20} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar ruta"
              aria-label="Buscar ruta por número o destino"
              autoComplete="off"
              enterKeyHint="search"
            />
            {query ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
              >
                <CloseIcon size={15} />
              </button>
            ) : null}
          </label>
          <p role="status">{notice || 'Deja presionada una ruta para fijarla arriba.'}</p>
        </div>

        <ul className="routes-list">
          {shown.map((route) => {
            const isPinned = pinned.includes(route.id);
            return (
              <li key={route.id} className={route.id === activeId ? 'is-active' : ''}>
                <button
                  type="button"
                  className="routes-item"
                  onPointerDown={(event) => {
                    if (event.button !== 0) return;
                    cancelHold();
                    hold.current = {
                      x: event.clientX,
                      y: event.clientY,
                      done: false,
                      timer: window.setTimeout(() => {
                        hold.current.done = true;
                        togglePin(route);
                      }, HOLD_MS),
                    };
                  }}
                  onPointerMove={(event) => {
                    const { x, y } = hold.current;
                    if (Math.hypot(event.clientX - x, event.clientY - y) > MOVE_PX) cancelHold();
                  }}
                  onPointerUp={cancelHold}
                  onPointerCancel={cancelHold}
                  onPointerLeave={cancelHold}
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={() => {
                    if (hold.current.done) hold.current.done = false;
                    else onPick(route.id);
                  }}
                >
                  <span className="route-badge" style={{ backgroundColor: routeColor(route) }}>
                    {route.shortName}
                  </span>
                  <span>{route.longName}</span>
                </button>
                {isPinned ? (
                  <button
                    type="button"
                    className="routes-pin"
                    aria-label={`Quitar el pin de la ruta ${route.shortName}`}
                    onClick={() => togglePin(route)}
                  >
                    <PushpinIcon size={20} filled />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
        {shown.length === 0 ? (
          <p className="routes-empty">Ninguna ruta con ese nombre. Prueba con el número.</p>
        ) : (
          <p className="routes-empty">
            En noviembre de 2026 la prensa contó 24 rutas de la zona sin servicio, sin decir
            cuáles. Si una ya no pasa o cambió, <a href={hrefFor({ name: 'inbox' })}>avísale a Malla</a>.
          </p>
        )}
      </aside>
    </div>
  );
}
