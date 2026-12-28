import { useEffect, useState } from 'react';
import { banAccount, getProfile, setFollow, setVerified } from '../lib/api';
import type { Profile } from '../lib/social';
import { isPage, storyKey } from '../lib/social';
import { resetPosts } from '../lib/posts';
import { requireMe, useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { formatNumber, formatPhone } from '../lib/format';
import { goBack, hrefFor } from '../lib/router';
import { share } from '../lib/share';
import { mapsUrl } from '../lib/zone';
import { Avatar, Verified } from '../components/Avatar';
import { MoreMenu } from '../components/MoreMenu';
import { PostList } from '../components/PostList';
import { ChevronRightIcon, PinIcon, PlusIcon, StoreIcon, WhatsAppIcon } from '../components/Icons';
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
  const meId = me?.id;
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
  }, [handle, meId, attempt]);

  if (account) return <Page account={account} onChange={setAccount} />;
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

type PageProps = { account: Profile; onChange: (account: Profile) => void };

function Page({ account, onChange }: PageProps) {
  const { me, pages } = useSession();
  const [bioOpen, setBioOpen] = useState(false);
  const page = isPage(account);
  const isMe = account.id === me?.id;
  const hasStory = storyKey(account) !== null;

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
  const stat = (label: string, value: number) => (
    <div>
      <dt>{label}</dt>
      <dd>{formatNumber(value)}</dd>
    </div>
  );

  return (
    <div className="profile-view">
      <h1 className="sr-only">
        {page ? 'Página' : 'Perfil'} de {account.name}
      </h1>
      <div className="profile-head">
        {hasStory ? (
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
          {stat(account.posts === 1 ? 'Publicación' : 'Publicaciones', account.posts)}
          {stat(account.followers === 1 ? 'Seguidor' : 'Seguidores', account.followers)}
          {page ? null : stat('Siguiendo', account.following)}
        </dl>
      </div>

      <button
        type="button"
        className={`profile-bio ${bioOpen ? 'is-open' : ''}`}
        aria-expanded={bioOpen}
        onClick={() => setBioOpen(!bioOpen)}
      >
        <span>
          <strong>
            {account.name} <Verified account={account} size={18} />
          </strong>
          {page ? (
            <span className="profile-kind">{[account.kind === 'team' ? null : 'Página', account.category].filter(Boolean).join(' · ')}</span>
          ) : null}
          <span className="profile-bio-text">{account.bio}</span>
        </span>
        <ChevronRightIcon size={24} />
      </button>

      {account.place || account.phone ? (
        <div className="profile-contact">
          {account.place ? (
            <a
              href={mapsUrl(
                account.place,
                account.lat !== null && account.lng !== null
                  ? { lat: account.lat, lng: account.lng }
                  : null,
              )}
              target="_blank"
              rel="noreferrer"
            >
              <PinIcon size={20} />
              <span>{account.place}</span>
            </a>
          ) : null}
          {account.phone ? (
            <a href={`https://wa.me/52${account.phone}`} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={20} />
              <span>{formatPhone(account.phone)}</span>
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="profile-actions">
        {account.mine ? (
          <>
            <a
              className="button button-primary"
              href={hrefFor(page ? { name: 'publish', id: account.handle } : { name: 'create' })}
            >
              <PlusIcon size={20} />
              {page ? 'Publicar' : 'Crear'}
            </a>
            <a
              className="button button-outline"
              href={hrefFor(page ? { name: 'edit', id: account.handle } : { name: 'edit' })}
            >
              {page ? 'Editar página' : 'Editar perfil'}
            </a>
          </>
        ) : (
          <button
            type="button"
            className={`button ${account.followed ? 'button-outline' : 'button-primary'}`}
            aria-pressed={account.followed}
            onClick={() => void toggleFollow()}
          >
            {account.followed ? 'Siguiendo' : 'Seguir'}
          </button>
        )}
        <MoreMenu
          what={page ? 'la página' : 'el perfil'}
          report={account.mine || account.kind === 'team' ? null : { profile_id: account.id }}
          actions={[
            {
              label: 'Compartir',
              run: () =>
                void share(
                  `${account.name} (@${account.handle}) en Malla`,
                  hrefFor({ name: 'profile', id: account.handle }),
                ),
            },
            account.mine &&
              page && {
                label: 'Subir una historia',
                run: () => {
                  window.location.hash = hrefFor({ name: 'newStory', id: account.handle });
                },
              },
            me?.is_moderator &&
              account.kind !== 'team' && {
                label: account.verified ? 'Quitar verificado' : 'Dar verificado',
                run: async () => {
                  const verified = !account.verified;
                  await setVerified(account.id, verified);
                  onChange({ ...account, verified });
                  resetPosts();
                },
              },
            me?.is_moderator &&
              !account.mine &&
              account.kind !== 'team' && {
                label: 'Suspender la cuenta',
                confirm: {
                  title: `¿Suspender a @${account.handle}?`,
                  note: 'Se oculta todo lo que publicó y ya no puede publicar.',
                },
                run: async () => {
                  await banAccount(account.id);
                  resetPosts();
                  window.setTimeout(() => goBack({ name: 'explore' }), 60);
                },
              },
          ]}
        />
      </div>

      {isMe && pages.length ? (
        <section className="profile-pages" aria-labelledby="pages-title">
          <h2 id="pages-title">Tus páginas</h2>
          <ul>
            {pages.map((item) => (
              <li key={item.id}>
                <a href={hrefFor({ name: 'profile', id: item.handle })}>
                  <Avatar account={item} size={38} />
                  <span>{item.name}</span>
                  <Verified account={item} />
                  <ChevronRightIcon size={18} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {account.kind === 'team' ? null : (
        <a
          className="profile-market"
          href={hrefFor({ name: 'marketplace', id: `de-${account.handle}` })}
        >
          <StoreIcon size={20} />
          {isMe ? 'Lo que vendes' : 'Lo que vende'}
          <ChevronRightIcon size={18} />
        </a>
      )}

      <div className="profile-posts">
        <PostList
          listKey={`profile:${account.id}`}
          query={{ by_author: account.id }}
          empty={
            account.mine ? (
              <EmptyState
                title={page ? 'Las publicaciones van aquí' : 'Tus publicaciones van aquí'}
                text={`Toca ${page ? 'Publicar' : 'Crear'} para subir la primera.`}
              />
            ) : (
              <p className="muted">Todavía no publica nada.</p>
            )
          }
        />
      </div>
    </div>
  );
}
