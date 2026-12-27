import { accountOf, EXPLORE_POSTS, isSample, POSTS, STORIES } from '../lib/social';
import { useSocial } from '../lib/socialState';
import { hrefFor } from '../lib/router';
import { Avatar } from '../components/Avatar';
import { PostCard } from '../components/PostCard';
import { EmptyState } from '../components/ui';

/** El ojo: lo que se publica cerca, aunque no sigas a esa cuenta. */
export function ExploreView() {
  return (
    <div className="feed-view">
      <h1 className="sr-only">Explorar</h1>
      {EXPLORE_POSTS.map((post, position) => (
        <PostCard key={post.id} post={post} eager={position === 0} />
      ))}
      <FeedEnd />
    </div>
  );
}

/** La casita: grupos, gente que conoces y cuentas que sigues. */
export function HomeView() {
  const { follows } = useSocial();
  const people = follows.map(accountOf);
  const circles = [accountOf('malla'), ...people.filter((account) => account.id !== 'malla')];
  const posts = POSTS.filter((post) => follows.includes(post.accountId));

  return (
    <div className="feed-view">
      <h1 className="sr-only">Tu gente</h1>
      <ul className="circles" aria-label="Historias y cuentas que sigues">
        {circles.map((account) => {
          const hasStory = Boolean(STORIES[account.id]);
          return (
            <li key={account.id}>
              <a
                href={hrefFor({ name: hasStory ? 'story' : 'profile', id: account.id })}
                aria-label={hasStory ? `Ver la historia de ${account.name}` : account.name}
              >
                <Avatar account={account} size={64} ring />
                <span>{account.name}</span>
              </a>
            </li>
          );
        })}
      </ul>
      {posts.length === 0 ? (
        <div className="view">
          <EmptyState
            title="Todavía no sigues a nadie"
            text="Busca publicaciones cerca de ti y sigue las cuentas que te gusten."
            action={
              <a className="button button-primary" href={hrefFor({ name: 'explore' })}>
                Explorar
              </a>
            }
          />
        </div>
      ) : (
        <>
          {posts.map((post, position) => (
            <PostCard key={post.id} post={post} eager={position === 0} />
          ))}
          <FeedEnd samples={posts.some((post) => isSample(accountOf(post.accountId)))} />
        </>
      )}
    </div>
  );
}

function FeedEnd({ samples = true }: { samples?: boolean }) {
  return (
    <p className="feed-end">
      Eso es todo por ahora.
      {samples ? ' Las cuentas marcadas como “Ejemplo” no son personas reales.' : ''}
    </p>
  );
}
