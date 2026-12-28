import { useRef } from 'react';
import type { Post } from '../lib/social';
import { setCommentCount, usePosts } from '../lib/posts';
import { goBack, hrefFor } from '../lib/router';
import { Comments } from '../components/Comments';
import { PostActions, PostOwner, PostPhoto, PostPlace } from '../components/PostCard';
import { ChevronRightIcon, GroupIcon } from '../components/Icons';
import { ErrorState, LoadingBlock, Missing } from '../components/ui';

export function PostView({ id }: { id: string }) {
  const { posts, loading, error, more } = usePosts(`post:${id}`, { only_post: id });
  const post = posts[0];
  if (post) return <OpenPost post={post} />;
  if (loading) {
    return (
      <div className="view">
        <LoadingBlock lines={4} />
      </div>
    );
  }
  return error ? (
    <div className="view">
      <ErrorState message={error} onRetry={more} />
    </div>
  ) : (
    <Missing />
  );
}

function OpenPost({ post }: { post: Post }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className={`post-view ${post.image ? '' : 'post-card--text'}`}>
      <h1 className="sr-only">Publicación</h1>
      <PostPhoto post={post} eager full />
      <div className="post-body">
        {post.group ? (
          <a className="post-group" href={hrefFor({ name: 'group', id: post.group.id })}>
            <GroupIcon size={16} />
            {post.group.name}
          </a>
        ) : null}
        <PostOwner post={post} onRemoved={() => goBack({ name: 'explore' })} />
        {post.caption ? <p className="post-caption">{post.caption}</p> : null}
        <PostPlace place={post.place} point={post.point} />
        <PostActions post={post} onComment={() => inputRef.current?.focus()} />
      </div>
      {post.link ? (
        <a className="post-link" href={post.link.href}>
          {post.link.label}
          <ChevronRightIcon size={18} />
        </a>
      ) : null}
      <Comments
        target={{ post_id: post.id }}
        title="Comentarios"
        empty="Todavía no hay comentarios. Escribe el primero."
        placeholder="Escribe un comentario"
        owner={post.author}
        mine={post.mine}
        inputRef={inputRef}
        onCount={(total) => setCommentCount(post.id, total)}
      />
    </div>
  );
}
