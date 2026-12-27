import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { deleteComment, getComments, REPORT_REASONS, sendComment, sendReport } from '../lib/api';
import type { ReportTarget } from '../lib/api';
import type { Comment, Post } from '../lib/social';
import { COMMENT_MAX } from '../lib/social';
import { removePost, setCommentCount, usePosts } from '../lib/posts';
import { requireMe, useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { useOverlay } from '../lib/useOverlay';
import { goBack, hrefFor } from '../lib/router';
import { ActionSheet } from '../components/ActionSheet';
import { Avatar } from '../components/Avatar';
import { PostActions, PostByline, PostPhoto, PostPlace } from '../components/PostCard';
import { ChevronRightIcon, CloseIcon, FlagIcon, SendIcon, TrashIcon } from '../components/Icons';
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
  const { me } = useSession();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const sheet = useOverlay();
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const canDelete = me !== null && (me.id === post.author.id || me.is_moderator);

  const load = useCallback(async () => {
    try {
      const found = await getComments(post.id);
      setComments(found);
      setCommentCount(post.id, found.length);
    } catch (cause) {
      setError(explain(cause));
    }
  }, [post.id]);
  useEffect(() => void load(), [load, me?.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending || !requireMe()) return;
    setSending(true);
    setError('');
    try {
      await sendComment(post.id, text);
      setDraft('');
      await load();
      window.requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'end' }));
    } catch (cause) {
      setError(explain(cause));
    }
    setSending(false);
  };

  const handleDelete = async (comment: Comment) => {
    setError('');
    try {
      await deleteComment(comment.id);
      await load();
    } catch (cause) {
      setError(explain(cause));
    }
  };

  const openSheet = (target: ReportTarget | null) => {
    if (!requireMe()) return;
    setNotice('');
    setReporting(target);
    sheet.show();
  };

  return (
    <div className="post-view">
      <h1 className="sr-only">Publicación</h1>
      <PostPhoto post={post} eager full />
      <div className="post-body">
        <div className="post-owner">
          <PostByline post={post} />
          {canDelete ? (
            <button type="button" aria-label="Borrar publicación" onClick={() => openSheet(null)}>
              <TrashIcon size={21} />
            </button>
          ) : post.author.kind === 'team' ? null : (
            <button
              type="button"
              aria-label="Reportar publicación"
              onClick={() => openSheet({ post_id: post.id })}
            >
              <FlagIcon size={21} />
            </button>
          )}
        </div>
        {post.caption ? <p className="post-caption">{post.caption}</p> : null}
        <PostPlace place={post.place} />
        <PostActions post={post} onComment={() => inputRef.current?.focus()} />
        <p className="post-notice" role="status">
          {notice}
        </p>
      </div>
      {post.link ? (
        <a className="post-link" href={post.link.href}>
          {post.link.label}
          <ChevronRightIcon size={18} />
        </a>
      ) : null}

      <section className="comments" aria-labelledby="comments-title">
        <h2 id="comments-title">Comentarios</h2>
        {comments === null ? (
          error ? null : <LoadingBlock lines={2} />
        ) : comments.length === 0 ? (
          <p className="comments-empty">Todavía no hay comentarios. Escribe el primero.</p>
        ) : (
          <ul>
            {comments.map((comment) => (
              <li className="comment" key={comment.id}>
                <div>
                  <p className="comment-author">
                    <a href={hrefFor({ name: 'profile', id: comment.handle })}>@{comment.handle}</a>
                  </p>
                  <p className="comment-text">{comment.text}</p>
                </div>
                {comment.can_delete ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(comment)}
                    aria-label={`Borrar el comentario de @${comment.handle}`}
                  >
                    <CloseIcon size={17} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSheet({ comment_id: comment.id })}
                    aria-label={`Reportar el comentario de @${comment.handle}`}
                  >
                    <FlagIcon size={17} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div ref={endRef} className="comments-end" />
      </section>

      {me ? (
        <form className="comment-form" onSubmit={(event) => void handleSubmit(event)}>
          <Avatar account={me} size={34} />
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={COMMENT_MAX}
            placeholder="Escribe un comentario"
            aria-label="Escribe un comentario"
            autoComplete="off"
            enterKeyHint="send"
          />
          <button type="submit" aria-label="Enviar comentario" disabled={!draft.trim() || sending}>
            <SendIcon size={22} />
          </button>
        </form>
      ) : (
        <a className="comment-form comment-login" href={hrefFor({ name: 'login' })}>
          Entra para comentar
        </a>
      )}

      {sheet.open ? (
        reporting ? (
          <ActionSheet
            title="¿Qué pasa con esto?"
            note="Lo revisa una persona. No se le avisa a quien lo publicó."
            options={REPORT_REASONS}
            onPick={async (reason) => {
              await sendReport(reporting, reason);
              setNotice('Gracias, lo vamos a revisar.');
              sheet.hide();
            }}
            onClose={sheet.hide}
          />
        ) : (
          <ActionSheet
            title="¿Borrar esta publicación?"
            note="Se borran también la foto y sus comentarios. No se puede deshacer."
            options={['Borrar publicación']}
            onPick={async () => {
              await removePost(post);
              // Quita el panel y la publicación del historial.
              sheet.hide();
              window.setTimeout(() => goBack({ name: 'explore' }), 60);
            }}
            onClose={sheet.hide}
          />
        )
      ) : null}
    </div>
  );
}
