import { hrefFor } from '../lib/router';
import { useSession } from '../lib/session';
import { Avatar, Verified } from '../components/Avatar';
import { ChevronRightIcon, PlusIcon } from '../components/Icons';
import { EmptyState } from '../components/ui';

/** Las páginas que maneja la persona. */
export function PagesView() {
  const { pages } = useSession();
  return (
    <div className="view">
      <h1 className="sr-only">Tus páginas</h1>
      <a className="button button-primary button-wide" href={hrefFor({ name: 'newPage' })}>
        <PlusIcon size={20} />
        Crear página
      </a>
      {pages.length ? (
        <ul className="row-list row-list--next">
          {pages.map((page) => (
            <li key={page.id}>
              <a href={hrefFor({ name: 'profile', id: page.handle })}>
                <Avatar account={page} size={44} />
                <span className="row-text">
                  <strong>
                    {page.name} <Verified account={page} />
                  </strong>
                  <small>@{page.handle}</small>
                </span>
                <ChevronRightIcon size={18} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Todavía no tienes páginas"
          text="Abre una para tu negocio, tu colonia o tu proyecto. La manejas desde esta cuenta y nadie ve quién está detrás."
        />
      )}
    </div>
  );
}
