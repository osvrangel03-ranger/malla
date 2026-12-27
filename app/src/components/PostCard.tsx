import { useEffect, useState } from 'react';
import type { Post } from '../lib/social';
import { accountOf, feedRatio, isSample } from '../lib/social';
import { toggleLike, useSocial } from '../lib/socialState';
import { formatNumber } from '../lib/format';
import { hrefFor } from '../lib/router';
import { share } from '../lib/share';
import { Avatar } from './Avatar';
import { CommentIcon, HeartIcon, ImageIcon, PinIcon, ShareIcon } from './Icons';

type PostPhotoProps = {
  post: Post;
  eager?: boolean;
  /** Con la publicación abierta la foto se ve completa, sin recorte. */
  full?: boolean;
};

export function PostPhoto({ post, eager = false, full = false }: PostPhotoProps) {
  const [width, height] = post.size;
  const style = { aspectRatio: full ? width / height : feedRatio(post.size) };
  if (!post.image) {
    return (
      <span className="post-photo post-photo--empty" style={style} role="img" aria-label={post.alt}>
        <ImageIcon size={46} />
      </span>
    );
  }
  return (
    <span className="post-photo" style={style}>
      <img
        src={post.image}
        alt={post.alt}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
      />
      <small>© OpenStreetMap</small>
    </span>
  );
}

export function PostByline({ post }: { post: Post }) {
  const account = accountOf(post.accountId);
  return (
    <a className="post-byline" href={hrefFor({ name: 'profile', id: account.id })}>
      <Avatar account={account} size={34} ring />
      <strong>@{account.handle}</strong>
      {isSample(account) ? <span className="sample-tag">Ejemplo</span> : null}
    </a>
  );
}

export function PostPlace({ place }: { place?: string }) {
  if (!place) return null;
  return (
    <p className="post-place">
      <PinIcon size={19} />
      {place}
    </p>
  );
}

export function PostActions({ post, onComment }: { post: Post; onComment?: () => void }) {
  const { likes, comments } = useSocial();
  const [notice, setNotice] = useState('');
  const liked = likes.includes(post.id);
  const likeCount = post.likes + (liked ? 1 : 0);
  const commentCount =
    post.comments.length + comments.filter((comment) => comment.postId === post.id).length;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleShare = async () => {
    const result = await share(
      `${post.caption} — @${accountOf(post.accountId).handle} en Malla`,
      hrefFor({ name: 'post', id: post.id }),
    );
    if (result === 'copied') setNotice('Copiado');
    if (result === 'failed') setNotice('No se pudo compartir');
  };

  const commentLabel = `Comentarios: ${commentCount}`;
  const commentContent = (
    <>
      <CommentIcon size={25} />
      {formatNumber(commentCount)}
    </>
  );

  return (
    <div className="post-actions">
      <button
        type="button"
        className={`post-action ${liked ? 'is-liked' : ''}`}
        aria-pressed={liked}
        aria-label={`Me gusta: ${likeCount}`}
        onClick={() => toggleLike(post.id)}
      >
        <HeartIcon size={25} filled={liked} />
        {formatNumber(likeCount)}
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
      <a href={href} aria-label={`Abrir publicación: ${post.caption}`}>
        <PostPhoto post={post} eager={eager} />
      </a>
      <div className="post-body">
        <PostByline post={post} />
        <a className="post-caption" href={href}>
          {post.caption}
        </a>
        <PostPlace place={post.place} />
        <PostActions post={post} />
      </div>
    </article>
  );
}
