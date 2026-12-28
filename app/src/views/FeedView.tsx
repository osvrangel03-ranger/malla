import { useEffect, useState } from 'react';
import { getFollows } from '../lib/api';
import type { Person } from '../lib/social';
import { MALLA, storyKey } from '../lib/social';
import { setStoryQueue } from '../lib/socialState';
import { useSession } from '../lib/session';
import { hrefFor } from '../lib/router';
import { Avatar } from '../components/Avatar';
import { PlusIcon } from '../components/Icons';
import { PostList } from '../components/PostList';
import { EmptyState, LoadingBlock } from '../components/ui';

/** El ojo: lo de tu zona que todavía no sigues, primero lo más movido. */
export function ExploreView() {
  const { status } = useSession();
  return (
    <div className="feed-view">
      <h1 className="sr-only">Explorar</h1>
      <PostList
        listKey="explore"
        query="explore"
        empty={
          <EmptyState
            title={status === 'in' ? 'Ya viste todo lo de tu zona' : 'Todavía no hay publicaciones'}
            text={
              status === 'in'
                ? 'Aquí sale lo de cuentas que no sigues. Lo de tu gente está en la casita.'
                : 'La primera puede ser la tuya.'
            }
          />
        }
      />
    </div>
  );
}

/** La casita, lo primero al abrir: lo tuyo y las cuentas que sigues. */
export function HomeView() {
  const { status, me: person } = useSession();
  const [follows, setFollows] = useState<Person[]>([]);

  useEffect(() => {
    if (status !== 'in') return setFollows([]);
    let alive = true;
    getFollows()
      .then((people) => alive && setFollows(people))
      // La lista de abajo ya avisa si no hay conexión.
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [status]);

  const me = person && { ...person, story: follows.find((item) => item.id === person.id)?.story };
  // Malla va siempre; si ya la sigues, con su historia más nueva.
  const team = follows.find((account) => account.id === MALLA.id) ?? MALLA;
  const circles = [team, ...follows.filter((account) => account.id !== MALLA.id)];
  // Al terminar una historia sigue la de la siguiente cuenta.
  const queue = circles.filter((account) => storyKey(account)).map((account) => account.handle);

  return (
    <div className="feed-view">
      <h1 className="sr-only">Inicio</h1>
      <ul className="circles" aria-label="Historias y cuentas que sigues">
        {me && !me.story ? (
          <li>
            <a href={hrefFor({ name: 'newStory' })} aria-label="Subir una historia">
              <span className="circle-add">
                <PlusIcon size={26} />
              </span>
              <span>Tu historia</span>
            </a>
          </li>
        ) : null}
        {circles.filter((account) => account.id !== me?.id || account.story).map((account) => {
          const hasStory = storyKey(account) !== null;
          return (
            <li key={account.id}>
              <a
                href={hrefFor({ name: hasStory ? 'story' : 'profile', id: account.handle })}
                onClick={() => hasStory && setStoryQueue(queue)}
                aria-label={hasStory ? `Ver la historia de ${account.name}` : account.name}
              >
                <Avatar account={account} size={64} ring />
                <span>{account.name}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {status === 'in' ? (
        <PostList
          listKey="home"
          query={{ only_following: true }}
          empty={
            <EmptyState
              title="Todavía no sigues a nadie"
              text="Busca publicaciones cerca de ti y sigue las cuentas que te gusten."
              action={
                <a className="button button-primary" href={hrefFor({ name: 'explore' })}>
                  Explorar
                </a>
              }
            />
          }
        />
      ) : (
        <div className="view">
          {status === 'loading' ? (
            <LoadingBlock lines={3} />
          ) : (
            <EmptyState
              title="Aquí va tu gente"
              text="Entra para ver lo que publican las cuentas que sigues."
              action={
                <>
                  <a className="button button-primary" href={hrefFor({ name: 'login' })}>
                    Entrar
                  </a>
                  <a className="button button-outline" href={hrefFor({ name: 'explore' })}>
                    Explorar sin cuenta
                  </a>
                </>
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
