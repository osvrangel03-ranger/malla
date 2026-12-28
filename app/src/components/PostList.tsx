import type { ReactNode } from 'react';
import type { ListQuery } from '../lib/api';
import { usePosts } from '../lib/posts';
import { PostCard } from './PostCard';
import { ErrorState, LoadingBlock } from './ui';

type PostListProps = { listKey: string; query: ListQuery; empty: ReactNode; inGroup?: boolean };

export function PostList({ listKey, query, empty, inGroup }: PostListProps) {
  const { posts, loading, done, error, more } = usePosts(listKey, query);

  return (
    <>
      {posts.map((post, position) => (
        <PostCard key={post.id} post={post} eager={position === 0} inGroup={inGroup} />
      ))}
      {error ? (
        <div className="view">
          <ErrorState message={error} onRetry={more} />
        </div>
      ) : loading ? (
        <div className="view">
          <LoadingBlock lines={3} />
        </div>
      ) : !done ? (
        <div className="view">
          <button type="button" className="button button-outline button-wide" onClick={more}>
            Ver más
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="view">{empty}</div>
      ) : (
        <p className="feed-end">Eso es todo por ahora.</p>
      )}
    </>
  );
}
