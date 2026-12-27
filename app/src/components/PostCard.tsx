import { useEffect, useState } from 'react';
import type { Post } from '../lib/social';
import { feedRatio } from '../lib/social';
import { toggleLike } from '../lib/posts';
import { formatNumber } from '../lib/format';
import { hrefFor } from '../lib/router';
import { share } from '../lib/share';
import { photoUrl } from '../lib/supabase';
import { Avatar } from './Avatar';
import { CommentIcon, HeartIcon, PinIcon, ShareIcon } from './Icons';

type PostPhotoProps = {
  post: Post;
  eager?: boolean;
  /** Con la publicación abierta la foto se ve completa, sin recorte. */
  full?: boolean;
};

export function PostPhoto({ post, eager = false, full = false }: PostPhotoProps) {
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
    <a className="post-byline" href={hrefFor({ name: 'profile', id: post.author.handle })}>
      <Avatar account={post.author} size={34} ring />
      <strong>@{post.author.handle}</strong>
    </a>
  );
}

export function PostPlace({ place }: { place: string | null }) {
  if (!place) return null;
  return (
    <p className="post-place">
      <PinIcon size={19} />
      {place}
    </p>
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

export function PostCard({ post, eager }: { post: Post; eager?: boolean }) {
  const href = hrefFor({ name: 'post', id: post.id });
  return (
    <article className="post-card">
      <a href={href} aria-label={`Abrir publicación: ${post.caption || `foto de @${post.author.handle}`}`}>
        <PostPhoto post={post} eager={eager} />
      </a>
      <div className="post-body">
        <PostByline post={post} />
        {post.caption ? (
          <a className="post-caption" href={href}>
            {post.caption}
          </a>
        ) : null}
        <PostPlace place={post.place} />
        <PostActions post={post} />
      </div>
    </article>
  );
}
