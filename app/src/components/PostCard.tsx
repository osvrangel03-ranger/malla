import { useEffect, useState } from 'react';
import type { Point, Post } from '../lib/social';
import { feedRatio } from '../lib/social';
import { removePost, toggleLike } from '../lib/posts';
import { formatAgo, formatNumber } from '../lib/format';
import { hrefFor } from '../lib/router';
import { share } from '../lib/share';
import { photoUrl } from '../lib/supabase';
import { mapsUrl } from '../lib/zone';
import { AvatarLink, Verified } from './Avatar';
import { CommentIcon, GroupIcon, HeartIcon, PinIcon, ShareIcon } from './Icons';
import { MoreMenu } from './MoreMenu';

type PostPhotoProps = {
  post: Post;
  eager?: boolean;
  /** Con la publicación abierta la foto se ve completa, sin recorte. */
  full?: boolean;
};

export function PostPhoto({ post, eager = false, full = false }: PostPhotoProps) {
  if (!post.image) return null;
  const [width, height] = post.size;
  const isMap = post.image.startsWith('/');
  return (
    <span
      className="post-photo"
      style={{ aspectRatio: full ? width / height : feedRatio(post.size) }}
    >
      <img
        src={photoUrl(post.image)}
        // Permite guardar la foto en el teléfono y no volver a descargarla.
        crossOrigin={isMap ? undefined : 'anonymous'}
        alt={post.alt || `Foto de @${post.author.handle}`}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
      />
      {isMap ? <small>© OpenStreetMap</small> : null}
    </span>
  );
}

export function PostByline({ post }: { post: Post }) {
  return (
    <div className="post-byline">
      <AvatarLink account={post.author} size={34} />
      <a href={hrefFor({ name: 'profile', id: post.author.handle })}>
        <strong>@{post.author.handle}</strong>
        <Verified account={post.author} />
      </a>
    </div>
  );
}

/** Quién publicó y los tres puntos. */
export function PostOwner({ post, onRemoved }: { post: Post; onRemoved?: () => void }) {
  return (
    <div className="post-owner">
      <PostByline post={post} />
      <time dateTime={post.createdAt}>{formatAgo(post.createdAt)}</time>
      <MoreMenu
        what="la publicación"
        report={post.mine || post.author.kind === 'team' ? null : { post_id: post.id }}
        actions={[
          post.place !== null && {
            label: 'Ver el lugar en Google Maps',
            run: () => void window.open(mapsUrl(post.place ?? '', post.point), '_blank', 'noopener'),
          },
          post.canDelete && {
            label: 'Borrar publicación',
            confirm: {
              title: '¿Borrar esta publicación?',
              note: 'Se borran también la foto y sus comentarios. No se puede deshacer.',
            },
            run: async () => {
              await removePost(post);
              if (onRemoved) window.setTimeout(onRemoved, 60);
            },
          },
        ]}
      />
    </div>
  );
}

/** El lugar es opcional; al tocarlo se abre en Google Maps. */
export function PostPlace({ place, point }: { place: string | null; point?: Point | null }) {
  if (!place) return null;
  return (
    <a
      className="post-place"
      href={mapsUrl(place, point)}
      target="_blank"
      rel="noreferrer"
      aria-label={`${place}, abrir en Google Maps`}
    >
      <PinIcon size={19} />
      <span>{place}</span>
    </a>
  );
}

export function PostActions({ post, onComment }: { post: Post; onComment?: () => void }) {
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleShare = async () => {
    const result = await share(
      [post.caption, `@${post.author.handle} en Malla`].filter(Boolean).join(' — '),
      hrefFor({ name: 'post', id: post.id }),
    );
    if (result === 'copied') setNotice('Copiado');
    if (result === 'failed') setNotice('No se pudo compartir');
  };

  const commentLabel = `Comentarios: ${post.comments}`;
  const commentContent = (
    <>
      <CommentIcon size={25} />
      {formatNumber(post.comments)}
    </>
  );

  return (
    <div className="post-actions">
      <button
        type="button"
        className={`post-action ${post.liked ? 'is-liked' : ''}`}
        aria-pressed={post.liked}
        aria-label={`Me gusta: ${post.likes}`}
        onClick={() => void toggleLike(post)}
      >
        <HeartIcon size={25} filled={post.liked} />
        {formatNumber(post.likes)}
      </button>
      {onComment ? (
        <button type="button" className="post-action" aria-label={commentLabel} onClick={onComment}>
          {commentContent}
        </button>
      ) : (
        <a
          className="post-action"
          aria-label={commentLabel}
          href={hrefFor({ name: 'post', id: post.id })}
        >
          {commentContent}
        </a>
      )}
      <button type="button" className="post-action" aria-label="Compartir" onClick={handleShare}>
        <ShareIcon size={23} />
      </button>
      <span className="post-notice" role="status">
        {notice}
      </span>
    </div>
  );
}

type PostCardProps = { post: Post; eager?: boolean; /** Dentro del grupo no hace falta decir de cuál es. */ inGroup?: boolean };

export function PostCard({ post, eager, inGroup }: PostCardProps) {
  const href = hrefFor({ name: 'post', id: post.id });
  return (
    <article className={`post-card ${post.image ? '' : 'post-card--text'}`}>
      {post.image ? <a href={href} aria-label={`Abrir publicación: ${post.caption || `foto de @${post.author.handle}`}`}>
        <PostPhoto post={post} eager={eager} />
      </a> : null}
      <div className="post-body">
        {post.group && !inGroup ? (
          <a className="post-group" href={hrefFor({ name: 'group', id: post.group.id })}>
            <GroupIcon size={16} />
            {post.group.name}
          </a>
        ) : null}
        <PostOwner post={post} />
        {post.caption ? (
          <a className="post-caption" href={href}>
            {post.caption}
          </a>
        ) : null}
        <PostPlace place={post.place} point={post.point} />
        <PostActions post={post} />
      </div>
    </article>
  );
}
