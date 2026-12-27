import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Account, Post } from '../lib/social';
import { accountOf, ME } from '../lib/social';
import { addComment, COMMENT_MAX, removeComment, useSocial } from '../lib/socialState';
import { hrefFor } from '../lib/router';
import { Avatar } from '../components/Avatar';
import { PostActions, PostByline, PostPhoto, PostPlace } from '../components/PostCard';
import { ChevronRightIcon, CloseIcon, SendIcon } from '../components/Icons';

export function PostView({ post }: { post: Post }) {
  const { comments } = useSocial();
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const me = accountOf(ME);
  const mine = comments.filter((comment) => comment.postId === post.id);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    addComment(post.id, draft);
    setDraft('');
    window.requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'end' }));
  };

  return (
    <div className="post-view">
      <h1 className="sr-only">Publicación</h1>
      <PostPhoto post={post} eager full />
      <div className="post-body">
        <PostByline post={post} />
        <p className="post-caption">{post.caption}</p>
        <PostPlace place={post.place} />
        <PostActions post={post} onComment={() => inputRef.current?.focus()} />
      </div>
      {post.link ? (
        <a className="post-link" href={post.link.href}>
          {post.link.label}
          <ChevronRightIcon size={18} />
        </a>
      ) : null}

      <section className="comments" aria-labelledby="comments-title">
        <h2 id="comments-title">Comentarios</h2>
        {post.comments.length + mine.length === 0 ? (
          <p className="comments-empty">Todavía no hay comentarios. Escribe el primero.</p>
        ) : (
          <ul>
            {post.comments.map((comment) => (
              <CommentRow
                key={comment.id}
                account={accountOf(comment.accountId)}
                text={comment.text}
              />
            ))}
            {mine.map((comment) => (
              <CommentRow
                key={comment.id}
                account={me}
                text={comment.text}
                onRemove={() => removeComment(comment.id)}
              />
            ))}
          </ul>
        )}
        <div ref={endRef} className="comments-end" />
      </section>

      <form className="comment-form" onSubmit={handleSubmit}>
        <Avatar account={me} size={34} />
        <input
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={COMMENT_MAX}
          placeholder="Comenta (solo se ve aquí)"
          aria-label="Escribe un comentario. Por ahora solo se guarda en este teléfono."
          autoComplete="off"
          enterKeyHint="send"
        />
        <button type="submit" aria-label="Enviar comentario" disabled={!draft.trim()}>
          <SendIcon size={22} />
        </button>
      </form>
    </div>
  );
}

function CommentRow({
  account,
  text,
  onRemove,
}: {
  account: Account;
  text: string;
  onRemove?: () => void;
}) {
  const href = hrefFor(account.id === ME ? { name: 'me' } : { name: 'profile', id: account.id });
  return (
    <li className="comment">
      <div>
        <p className="comment-author">
          <a href={href}>@{account.handle}</a>
        </p>
        <p className="comment-text">{text}</p>
      </div>
      {onRemove ? (
        <button type="button" onClick={onRemove} aria-label="Borrar mi comentario">
          <CloseIcon size={17} />
        </button>
      ) : null}
    </li>
  );
}
