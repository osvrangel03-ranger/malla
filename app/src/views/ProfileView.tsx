import { useState } from 'react';
import type { Account } from '../lib/social';
import { ME, POSTS, STORIES } from '../lib/social';
import { toggleFollow, useSocial } from '../lib/socialState';
import { formatNumber } from '../lib/format';
import { hrefFor } from '../lib/router';
import { Avatar } from '../components/Avatar';
import { PostPhoto } from '../components/PostCard';
import { ChevronRightIcon, ImageIcon } from '../components/Icons';

export function ProfileView({ account }: { account: Account }) {
  const { follows } = useSocial();
  const [bioOpen, setBioOpen] = useState(false);
  const isMe = account.id === ME;
  const isGroup = account.kind === 'group';
  const isFollowed = follows.includes(account.id);
  const posts = POSTS.filter((post) => post.accountId === account.id);

  const stats = [
    {
      label: isGroup ? 'Miembros' : 'Seguidores',
      value: account.followers + (isFollowed ? 1 : 0),
    },
    isGroup
      ? { label: 'Publicaciones', value: posts.length }
      : { label: 'Siguiendo', value: isMe ? follows.length : account.following },
  ];
  const followLabel = isGroup
    ? isFollowed
      ? 'Estás en el grupo'
      : 'Unirme'
    : isFollowed
      ? 'Siguiendo'
      : 'Seguir';

  const avatar = <Avatar account={account} size={84} ring />;

  return (
    <div className="profile-view">
      <h1 className="sr-only">Perfil de {account.name}</h1>
      <div className="profile-head">
        {STORIES[account.id] ? (
          <a
            href={hrefFor({ name: 'story', id: account.id })}
            aria-label={`Ver la historia de ${account.name}`}
          >
            {avatar}
          </a>
        ) : (
          avatar
        )}
        <dl className="profile-stats">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{formatNumber(stat.value)}</dd>
            </div>
          ))}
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

      {isMe ? null : (
        <button
          type="button"
          className={`button profile-follow ${isFollowed ? 'button-outline' : 'button-primary'}`}
          aria-pressed={isFollowed}
          onClick={() => toggleFollow(account.id)}
        >
          {followLabel}
        </button>
      )}

      {posts.length > 0 ? (
        <div className="profile-posts">
          {posts.map((post, position) => (
            <a
              key={post.id}
              href={hrefFor({ name: 'post', id: post.id })}
              aria-label={`Abrir publicación: ${post.caption}`}
            >
              <PostPhoto post={post} eager={position === 0} />
            </a>
          ))}
        </div>
      ) : (
        <div className="profile-empty">
          <span className="post-photo post-photo--empty" aria-hidden="true">
            <ImageIcon size={46} />
          </span>
          <p>Tus fotos van aquí. Podrás publicar cuando existan las cuentas.</p>
        </div>
      )}
    </div>
  );
}
