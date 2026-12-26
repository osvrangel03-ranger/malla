import type { RouteIndexEntry } from '../types';
import { formatKm } from '../lib/format';
import { hrefFor } from '../lib/router';
import { BookmarkIcon, ChevronRightIcon } from './Icons';

type RouteCardProps = {
  route: RouteIndexEntry;
  saved?: boolean;
  onToggleSave?: (id: string) => void;
};

export function RouteCard({ route, saved = false, onToggleSave }: RouteCardProps) {
  return (
    <article className="route-row">
      <a className="route-row-link" href={hrefFor({ name: 'detail', id: route.id })}>
        <span className="route-row-number">{route.shortName}</span>
        <span className="route-row-copy">
          <span className="route-row-title">{route.longName}</span>
          <span className="route-row-meta">{formatKm(route.lengthMeters)}</span>
        </span>
        {onToggleSave ? null : <ChevronRightIcon size={18} className="route-row-chevron" />}
      </a>
      {onToggleSave ? (
        <button
          type="button"
          className={`route-row-save ${saved ? 'is-saved' : ''}`}
          onClick={() => onToggleSave(route.id)}
          aria-label={saved ? `Quitar ${route.shortName} de guardadas` : `Guardar ${route.shortName}`}
          aria-pressed={saved}
        >
          <BookmarkIcon size={19} filled={saved} />
        </button>
      ) : null}
    </article>
  );
}
