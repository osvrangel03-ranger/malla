import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { getInbox, getMessages, sendMessage } from '../lib/api';
import type { Me, Message, Thread } from '../lib/api';
import { formatAgo } from '../lib/format';
import { refreshMe } from '../lib/session';
import { MALLA } from '../lib/social';
import { explain } from '../lib/supabase';
import { hrefFor } from '../lib/router';
import { Avatar, Verified } from '../components/Avatar';
import { ChevronRightIcon, FlagIcon, PinIcon, SendIcon } from '../components/Icons';
import { EmptyState, ErrorState, LoadingBlock } from '../components/ui';

const EVERY_MS = 15_000;

/** Sin `userId` es mi conversación con Malla; con él, la que contesta moderación. */
export function ChatView({ userId }: { userId?: string }) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const total = messages?.length ?? 0;

  const load = useCallback(async () => {
    try {
      const found = await getMessages(userId);
      setMessages((current) => (current?.length === found.length ? current : found));
      setError('');
    } catch (cause) {
      setError(explain(cause));
    }
  }, [userId]);
  useEffect(() => {
    // Abrir la conversación la marca como leída: se actualizan los avisos.
    void load().then(refreshMe);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, EVERY_MS);
    return () => window.clearInterval(timer);
  }, [load]);
  useEffect(() => {
    if (total) endRef.current?.scrollIntoView({ block: 'end' });
  }, [total]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError('');
    try {
      await sendMessage(text, userId);
      setDraft('');
      await load();
    } catch (cause) {
      setError(explain(cause));
    }
    setSending(false);
  };

  return (
    <div className="chat">
      <h1 className="sr-only">Conversación</h1>
      {userId ? null : (
        <div className="chat-intro">
          <Avatar account={MALLA} size={54} />
          <p>
            Aquí hablas con el equipo de Malla. Cuéntanos qué le falta a la app, qué ruta cambió o cómo
            es el transporte en tu ciudad.
          </p>
        </div>
      )}
      {messages === null && !error ? <LoadingBlock lines={3} /> : null}
      <ol>
        {messages?.map((message) => {
          const own = message.from_team === Boolean(userId);
          return (
            <li key={message.id} className={own ? 'is-own' : ''}>
              <span className="sr-only">{own ? 'Tú: ' : message.from_team ? 'Malla: ' : 'Mensaje: '}</span>
              <p>{message.text}</p>
              <small>{formatAgo(message.created_at)}</small>
            </li>
          );
        })}
      </ol>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <div ref={endRef} className="comments-end" />
      <form className="comment-form" onSubmit={(event) => void handleSubmit(event)}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={1000}
          placeholder={userId ? 'Contestar como Malla' : 'Escribe a Malla'}
          aria-label={userId ? 'Contestar como Malla' : 'Escribe a Malla'}
          autoComplete="off"
          enterKeyHint="send"
        />
        <button type="submit" aria-label="Enviar" disabled={!draft.trim() || sending}>
          <SendIcon size={22} />
        </button>
      </form>
    </div>
  );
}

/** Para moderación: reportes, pioneros y mensajes en un solo lugar. */
export function AdminView({ me }: { me: Me }) {
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [onlyPioneers, setOnlyPioneers] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setThreads(await getInbox());
    } catch (cause) {
      setError(explain(cause));
    }
  }, []);
  useEffect(() => void load(), [load, me.pending]);

  const shown = threads?.filter((thread) => !onlyPioneers || thread.city) ?? [];

  return (
    <div className="view">
      <h1 className="sr-only">Administrar Malla</h1>
      <ul className="row-list">
        <li>
          <a href={hrefFor({ name: 'profile', id: MALLA.handle })}>
            <Avatar account={MALLA} size={42} />
            <span className="row-text">
              <strong>Página de Malla</strong>
              <small>Publicar, subir historias y editarla</small>
            </span>
            <ChevronRightIcon size={18} />
          </a>
        </li>
        <li>
          <a href={hrefFor({ name: 'reports' })}>
            <span className="row-icon">
              <FlagIcon size={22} />
            </span>
            <span className="row-text">
              <strong>Reportes</strong>
              <small>Lo que la gente avisa que está mal</small>
            </span>
            <ChevronRightIcon size={18} />
          </a>
        </li>
      </ul>

      <div className="tabs tabs--soft" role="group" aria-label="Buzón">
        <button type="button" aria-pressed={!onlyPioneers} onClick={() => setOnlyPioneers(false)}>
          Todo el buzón
        </button>
        <button type="button" aria-pressed={onlyPioneers} onClick={() => setOnlyPioneers(true)}>
          Pioneros
        </button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !threads ? (
        <LoadingBlock lines={3} />
      ) : shown.length === 0 ? (
        <EmptyState
          title={onlyPioneers ? 'Todavía no hay pioneros' : 'El buzón está vacío'}
          text={
            onlyPioneers
              ? 'Aquí aparece quien quiera abrir Malla en otra ciudad.'
              : 'Aquí llegan los mensajes para Malla.'
          }
        />
      ) : (
        <ul className="row-list">
          {shown.map((thread) => (
            <li key={thread.user_id}>
              <a href={hrefFor({ name: 'chat', id: thread.user_id })}>
                <Avatar account={thread} size={42} />
                <span className="row-text">
                  <strong>
                    @{thread.handle} <Verified account={thread} />
                  </strong>
                  {thread.city ? (
                    <span className="row-city">
                      <PinIcon size={14} />
                      {thread.city}, {thread.state}
                    </span>
                  ) : null}
                  <small>
                    {thread.last_from_team ? 'Malla: ' : ''}
                    {thread.last_text}
                  </small>
                </span>
                {thread.unread ? (
                  <span className="badge" aria-label={`${thread.unread} sin leer`}>
                    {thread.unread}
                  </span>
                ) : (
                  <small className="row-when">{formatAgo(thread.last_at)}</small>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
