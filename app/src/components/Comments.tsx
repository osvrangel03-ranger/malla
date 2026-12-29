import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { deleteComment, getComments, sendComment } from '../lib/api';
import type { CommentTarget } from '../lib/api';
import type { Comment, Person } from '../lib/social';
import { COMMENT_MAX } from '../lib/social';
import { requireMe, useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { hrefFor } from '../lib/router';
import { Avatar, AvatarLink, Verified } from './Avatar';
import { Count } from './Count';
import { SendIcon } from './Icons';
import { MoreMenu } from './MoreMenu';
import { LoadingBlock } from './ui';

type CommentsProps = {
  target: CommentTarget;
  title: string;
  empty: string;
  placeholder: string;
  /** Dueño de lo que se comenta: si es una página mía, contesto como la página. */
  owner: Person;
  mine: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onCount?: (total: number) => void;
};

export function Comments({
  target,
  title,
  empty,
  placeholder,
  owner,
  mine,
  inputRef,
  onCount,
}: CommentsProps) {
  const { me } = useSession();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const countRef = useRef(onCount);
  countRef.current = onCount;
  const speaker = mine && owner.kind !== 'person' ? owner : me;
  const key = JSON.stringify(target);

  const load = useCallback(async () => {
    try {
      const found = await getComments(JSON.parse(key) as CommentTarget);
      setComments(found);
      countRef.current?.(found.length);
    } catch (cause) {
      setError(explain(cause));
    }
  }, [key]);
  useEffect(() => void load(), [load, me?.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending || !requireMe() || !speaker) return;
    setSending(true);
    setError('');
    try {
      await sendComment(target, speaker.id, text);
      setDraft('');
      await load();
      window.requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'end' }));
    } catch (cause) {
      setError(explain(cause));
    }
    setSending(false);
  };

  return (
    <>
      <section className="comments" aria-labelledby="comments-title">
        <h2 id="comments-title">{title}</h2>
        {comments === null ? (
          error ? null : <LoadingBlock lines={2} />
        ) : comments.length === 0 ? (
          <p className="comments-empty">{empty}</p>
        ) : (
          <ul>
            {comments.map((comment) => (
              <li className="comment" key={comment.id}>
                <AvatarLink account={{ ...comment, id: comment.author_id, name: comment.handle }} size={34} />
                <div>
                  <p className="comment-author">
                    <a href={hrefFor({ name: 'profile', id: comment.handle })}>@{comment.handle}</a>
                    <Verified account={comment} />
                  </p>
                  <p className="comment-text">{comment.text}</p>
                </div>
                <MoreMenu
                  what={`el comentario de @${comment.handle}`}
                  size={19}
                  report={comment.can_delete || comment.kind === 'team' ? null : { comment_id: comment.id }}
                  actions={[
                    comment.can_delete && {
                      label: 'Borrar comentario',
                      run: async () => {
                        setError('');
                        try {
                          await deleteComment(comment.id);
                          await load();
                        } catch (cause) {
                          setError(explain(cause));
                        }
                      },
                    },
                  ]}
                />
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

      {speaker ? (
        <form className="comment-form" onSubmit={(event) => void handleSubmit(event)}>
          <Avatar account={speaker} size={34} />
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={COMMENT_MAX}
            placeholder={speaker === me ? placeholder : `Contestar como ${speaker.name}`}
            aria-label={placeholder}
            autoComplete="off"
            enterKeyHint="send"
          />
          {draft.length > COMMENT_MAX - 60 ? <Count value={draft} max={COMMENT_MAX} /> : null}
          <button type="submit" aria-label="Enviar" disabled={!draft.trim() || sending}>
            <SendIcon size={22} />
          </button>
        </form>
      ) : (
        <a className="comment-form comment-login" href={hrefFor({ name: 'login' })}>
          Entra para comentar
        </a>
      )}
    </>
  );
}
