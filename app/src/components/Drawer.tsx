import { useEffect, useRef, useState } from 'react';
import { hrefFor } from '../lib/router';
import { ChevronRightIcon, CloseIcon } from './Icons';

type Tool =
  | { id: string; name: string; description: string; status: 'active'; href: string }
  | { id: string; name: string; description: string; status: 'preview'; href: string }
  | { id: string; name: string; description: string; status: 'soon'; note: string };

const TOOLS: Tool[] = [
  {
    id: 'rutas',
    name: 'Transporte',
    description: 'rutas en el mapa.',
    status: 'active',
    href: hrefFor({ name: 'routes' }),
  },
  {
    id: 'marketplace',
    name: 'Marketplace',
    description: 'Comprar y vender cerca de casa.',
    status: 'preview',
    href: hrefFor({ name: 'marketplace' }),
  },
  {
    id: 'directorio',
    name: 'Directorio local',
    description: 'Negocios y oficios de tu colonia.',
    status: 'soon',
    note: 'Se activa cuando exista verificación de negocios y un directorio revisado. Todavía no recibe registros.',
  },
  {
    id: 'reportes',
    name: 'Reportes del barrio',
    description: 'Baches, fugas y luminarias.',
    status: 'soon',
    note: 'Necesita un canal con el municipio y moderación. Por ahora no recibe reportes.',
  },
  {
    id: 'eventos',
    name: 'Eventos',
    description: 'Qué pasa cerca de ti.',
    status: 'soon',
    note: 'Se abre cuando exista una comunidad que publique. Todavía no hay eventos que mostrar.',
  },
];

type DrawerProps = {
  onClose: () => void;
  routeCount: number | null;
};

export function Drawer({ onClose, routeCount }: DrawerProps) {
  const [openTool, setOpenTool] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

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
    };
  }, [onClose]);

  return (
    <div className="drawer-layer">
      <button type="button" className="drawer-scrim" aria-label="Cerrar menú" onClick={onClose} />
      <aside
        id="app-menu"
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
      >
        <div className="drawer-head">
          <span id="drawer-title" className="brand">
            <span className="brand-name">malla</span>
            <span className="brand-dot" aria-hidden="true" />
          </span>
          <button
            ref={closeRef}
            type="button"
            className="drawer-close"
            aria-label="Cerrar menú"
            onClick={onClose}
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="drawer-body">
          <p className="drawer-label">Herramientas</p>
          <ul className="drawer-list">
            {TOOLS.map((tool) =>
              tool.status !== 'soon' ? (
                <li key={tool.id}>
                  <a className="drawer-tool" href={tool.href} onClick={onClose}>
                    <span className="drawer-tool-text">
                      <span className="drawer-tool-name">{tool.name}</span>
                      <span className="drawer-tool-desc">
                        {tool.status === 'active' && routeCount ? `${routeCount} ` : ''}
                        {tool.description}
                      </span>
                    </span>
                    {tool.status === 'preview' ? (
                      <span className="drawer-tool-tag is-soon">En proceso</span>
                    ) : (
                      <ChevronRightIcon size={18} />
                    )}
                  </a>
                </li>
              ) : (
                <li key={tool.id}>
                  <button
                    type="button"
                    className={`drawer-tool ${openTool === tool.id ? 'is-open' : ''}`}
                    aria-expanded={openTool === tool.id}
                    onClick={() => setOpenTool(openTool === tool.id ? null : tool.id)}
                  >
                    <span className="drawer-tool-text">
                      <span className="drawer-tool-name">{tool.name}</span>
                      <span className="drawer-tool-desc">{tool.description}</span>
                    </span>
                    <span className="drawer-tool-tag is-soon">En proceso</span>
                  </button>
                  {openTool === tool.id ? (
                    <div className="drawer-note" role="status">
                      <p>{tool.note}</p>
                      <p className="drawer-note-status">En proceso · esperando actualizaciones</p>
                    </div>
                  ) : null}
                </li>
              ),
            )}
          </ul>
        </div>

        <div className="drawer-foot">
          <p>
            <a href={hrefFor({ name: 'rules' })} onClick={onClose}>
              Reglas y privacidad
            </a>
          </p>
          <p>Sin anuncios. Sin algoritmo.</p>
          <p className="drawer-version">Prototipo 0.4 · ZMST · dic 2026</p>
        </div>
      </aside>
    </div>
  );
}
