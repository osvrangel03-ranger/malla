import type { AppRoute } from '../lib/router';
import { hrefFor } from '../lib/router';
import { ChevronRightIcon, GroupIcon, ImageIcon, StoreIcon, StoryIcon, PageIcon } from '../components/Icons';

const OPTIONS: { route: AppRoute; name: string; text: string; Icon: typeof ImageIcon }[] = [
  { route: { name: 'publish' }, name: 'Publicación', text: 'Una foto que se queda en tu perfil', Icon: ImageIcon },
  { route: { name: 'newStory' }, name: 'Historia', text: 'Una foto que se borra en 24 horas', Icon: StoryIcon },
  { route: { name: 'sell' }, name: 'Artículo', text: 'Vende algo en el Marketplace', Icon: StoreIcon },
  { route: { name: 'newPage' }, name: 'Página', text: 'Para tu negocio, colonia o proyecto', Icon: PageIcon },
  { route: { name: 'newGroup' }, name: 'Grupo', text: 'Para platicar con tus vecinos', Icon: GroupIcon },
];

export function CreateView() {
  return (
    <div className="view">
      <h1 className="sr-only">Crear</h1>
      <ul className="row-list">
        {OPTIONS.map(({ route, name, text, Icon }) => (
          <li key={name}>
            <a href={hrefFor(route)}>
              <span className="row-icon">
                <Icon size={24} />
              </span>
              <span className="row-text">
                <strong>{name}</strong>
                <small>{text}</small>
              </span>
              <ChevronRightIcon size={18} />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
