import { useEffect, useState } from 'react';
import { getProfile, setFollow } from '../lib/api';
import type { Profile } from '../lib/social';
import { STORIES } from '../lib/social';
import { usePosts } from '../lib/posts';
import { requireMe, useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { formatNumber } from '../lib/format';
import { hrefFor } from '../lib/router';
import { Avatar } from '../components/Avatar';
import { PostPhoto } from '../components/PostCard';
import { ChevronRightIcon } from '../components/Icons';
import { EmptyState, ErrorState, LoadingBlock, Missing } from '../components/ui';

/** Mi pestaña de perfil: si no hay sesión, invita a entrar. */
export function MyProfileView() {
  const { status, me } = useSession();
  if (me) return <ProfileView handle={me.handle} />;
  return (
    <div className="view">
      {status === 'loading' ? (
        <LoadingBlock lines={4} />
      ) : (
        <EmptyState
          title="Tu perfil va aquí"
          text="Entra para publicar fotos, comentar y seguir a tu gente."
          action={
            <a className="button button-primary" href={hrefFor({ name: 'login' })}>
              Entrar
            </a>
          }
        />
      )}
    </div>
  );
}

export function ProfileView({ handle }: { handle: string }) {
  const { me } = useSession();
  const [account, setAccount] = useState<Profile | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setError('');
    getProfile(handle)
      .then((found) => alive && setAccount(found))
      .catch((cause: unknown) => alive && setError(explain(cause)));
    return () => {
      alive = false;
    };
  }, [handle, me, attempt]);

  if (account) return <Page account={account} isMe={account.id === me?.id} onChange={setAccount} />;
  if (error) {
    return (
      <div className="view">
        <ErrorState message={error} onRetry={() => setAttempt(attempt + 1)} />
      </div>
    );
  }
  return account === null ? (
    <Missing />
  ) : (
    <div className="view">
      <LoadingBlock lines={4} />
    </div>
  );
}

type PageProps = { account: Profile; isMe: boolean; onChange: (account: Profile) => void };

function Page({ account, isMe, onChange }: PageProps) {
  const { me } = useSession();
  const [bioOpen, setBioOpen] = useState(false);
  const list = usePosts(`profile:${account.id}`, { by_author: account.id });

  const toggleFollow = async () => {
    if (!requireMe()) return;
    const followed = !account.followed;
    onChange({ ...account, followed, followers: account.followers + (followed ? 1 : -1) });
    try {
      await setFollow(account.id, followed);
    } catch {
      onChange(account);
    }
  };

  const avatar = <Avatar account={account} size={84} ring />;

  return (
    <div className="profile-view">
      <h1 className="sr-only">Perfil de {account.name}</h1>
      <div className="profile-head">
        {STORIES[account.handle] ? (
          <a
            href={hrefFor({ name: 'story', id: account.handle })}
            aria-label={`Ver la historia de ${account.name}`}
          >
            {avatar}
          </a>
        ) : (
          avatar
        )}
        <dl className="profile-stats">
          <div>
            <dt>Seguidores</dt>
            <dd>{formatNumber(account.followers)}</dd>
          </div>
          <div>
            <dt>Siguiendo</dt>
            <dd>{formatNumber(account.following)}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        className={`profile-bio ${bioOpen ? 'is-open' : ''}`}
        aria-expanded={bioOpen}
        onClick={() => setBioOpen(!bioOpen)}
      >
        <span>
          <strong>{account.name}</strong>
          <span className="profile-bio-text">{account.bio}</span>
        </span>
        <ChevronRightIcon size={24} />
      </button>

      {isMe ? (
        <>
          <a className="button button-outline profile-follow" href={hrefFor({ name: 'edit' })}>
            Editar perfil
          </a>
          {me?.is_moderator ? (
            <a className="button button-outline profile-follow" href={hrefFor({ name: 'reports' })}>
              Revisar reportes
            </a>
          ) : null}
        </>
      ) : (
        <button
          type="button"
          className={`button profile-follow ${account.followed ? 'button-outline' : 'button-primary'}`}
          aria-pressed={account.followed}
          onClick={() => void toggleFollow()}
        >
          {account.followed ? 'Siguiendo' : 'Seguir'}
        </button>
      )}

      <div className="profile-posts">
        {list.posts.map((post, position) => (
          <a
            key={post.id}
            href={hrefFor({ name: 'post', id: post.id })}
            aria-label={`Abrir publicación: ${post.caption || `foto ${position + 1}`}`}
          >
            <PostPhoto post={post} eager={position === 0} />
          </a>
        ))}
      </div>
      {list.error || list.loading || !list.done ? (
        <div className="view">
          {list.error ? (
            <ErrorState message={list.error} onRetry={list.more} />
          ) : list.loading ? (
            <LoadingBlock lines={2} />
          ) : (
            <button type="button" className="button button-outline button-wide" onClick={list.more}>
              Ver más
            </button>
          )}
        </div>
      ) : list.posts.length === 0 ? (
        <div className="view">
          {isMe ? (
            <EmptyState
              title="Tus fotos van aquí"
              text="Publica la primera."
              action={
                <a className="button button-primary" href={hrefFor({ name: 'publish' })}>
                  Publicar
                </a>
              }
            />
          ) : (
            <p className="muted">Todavía no publica nada.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
