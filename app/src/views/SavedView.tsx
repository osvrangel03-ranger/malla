import type { RouteIndex } from '../types';
import { hrefFor } from '../lib/router';
import { useSaved } from '../lib/saved';
import { RouteCard } from '../components/RouteCard';
import { EmptyState } from '../components/ui';

type SavedViewProps = {
  index: RouteIndex;
};

export function SavedView({ index }: SavedViewProps) {
  const { ids, toggle } = useSaved();
  const byId = new Map(index.routes.map((route) => [route.id, route]));
  const savedRoutes = ids
    .slice()
    .reverse()
    .map((id) => byId.get(id))
    .filter((route): route is NonNullable<typeof route> => Boolean(route));

  return (
    <div className="view saved-view">
      <header className="page-head">
        <h1>Guardadas</h1>
        <p>
          {savedRoutes.length > 0
            ? `${savedRoutes.length} ${savedRoutes.length === 1 ? 'ruta' : 'rutas'} en este teléfono`
            : 'Sin cuenta y sin servidor'}
        </p>
      </header>

      {savedRoutes.length === 0 ? (
        <EmptyState
          title="Aquí van tus rutas"
          text="Abre una ruta y toca el marcador. Se queda en este teléfono, sin cuenta y sin conexión."
          action={
            <a className="button button-primary" href={hrefFor({ name: 'routes' })}>
              Buscar rutas
            </a>
          }
        />
      ) : (
        <>
          <div className="route-list">
            {savedRoutes.map((route) => (
              <RouteCard key={route.id} route={route} saved onToggleSave={toggle} />
            ))}
          </div>
          <p className="footnote">
            Si borras los datos del sitio, se pierden. No hay cuentas ni sincronización.
          </p>
        </>
      )}
    </div>
  );
}
