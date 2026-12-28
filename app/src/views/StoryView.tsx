import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { deleteStory, getProfile, getStories } from '../lib/api';
import type { Person, Story } from '../lib/social';
import { MALLA, STORIES } from '../lib/social';
import { markSeen, nextStory, refreshRings, toggleStoryLike, useStories } from '../lib/socialState';
import { explain, photoUrl } from '../lib/supabase';
import { goBack, hrefFor } from '../lib/router';
import { Avatar, Verified } from '../components/Avatar';
import { CloseIcon, HeartIcon } from '../components/Icons';
import { MoreMenu } from '../components/MoreMenu';
import { ErrorState, Missing } from '../components/ui';

const HOLD_MS = 300;
const TAP_PX = 12;
const CLOSE_PX = 110;

type Loaded = { account: Person; stories: Story[] };

export function StoryView({ handle }: { handle: string }) {
  const [loaded, setLoaded] = useState<Loaded | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const included = STORIES[handle];
    Promise.all([getProfile(handle), getStories(handle)])
      .then(([account, stories]) => {
        // Malla tiene unas incluidas para cuando no hay nuevas.
        const list = stories.length ? stories : (included ?? []);
        if (alive) setLoaded(account && list.length ? { account, stories: list } : null);
      })
      .catch((cause: unknown) => {
        if (!alive) return;
        if (included) setLoaded({ account: MALLA, stories: included });
        else setError(explain(cause));
      });
    return () => {
      alive = false;
    };
  }, [handle]);

  if (loaded) return <Player {...loaded} />;
  if (loaded === null) return <Missing />;
  return error ? (
    <div className="view">
      <ErrorState message={error} onRetry={() => goBack({ name: 'home' })} />
    </div>
  ) : (
    <div className="story" role="status" aria-label="Cargando historia" />
  );
}

function Player({ account, stories }: Loaded) {
  const { likes } = useStories();
  const [position, setPosition] = useState(0);
  const [held, setHeld] = useState(false);
  const [menu, setMenu] = useState(false);
  // El tiempo empieza cuando la foto ya se ve.
  const [ready, setReady] = useState('');
  const [drag, setDrag] = useState(0);
  const press = useRef<{ at: number; x: number; y: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const story = stories[position]!;
  const included = story.image.startsWith('/');
  const liked = likes.includes(story.id);
  const paused = held || menu || ready !== story.id;

  const close = () => goBack({ name: 'profile', id: account.handle });
  const next = () => {
    if (position < stories.length - 1) return setPosition(position + 1);
    const following = nextStory(account.handle);
    if (following) window.location.replace(hrefFor({ name: 'story', id: following }));
    else close();
  };
  const previous = () => setPosition(Math.max(0, position - 1));

  useEffect(
    () => markSeen(included ? account.handle : stories.at(-1)!.id),
    [account.handle, included, stories],
  );

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (menu) return;
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') next();
      if (event.key === 'ArrowLeft') previous();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Mantener presionado pausa, un toque corto avanza o regresa y jalar hacia abajo cierra.
  const onControl = (event: PointerEvent) =>
    (event.target as Element).closest('a, button:not(.story-tap), .sheet-layer') !== null;
  const onDown = (event: PointerEvent) => {
    if (onControl(event)) return;
    press.current = { at: performance.now(), x: event.clientX, y: event.clientY };
    setHeld(true);
  };
  const onMove = (event: PointerEvent) => {
    if (!press.current) return;
    const down = event.clientY - press.current.y;
    setDrag(down > TAP_PX ? down : 0);
  };
  const onUp = (event: PointerEvent) => {
    const start = press.current;
    press.current = null;
    setHeld(false);
    setDrag(0);
    if (!start) return;
    if (event.clientY - start.y > CLOSE_PX) return close();
    const still =
      Math.abs(event.clientX - start.x) < TAP_PX && Math.abs(event.clientY - start.y) < TAP_PX;
    if (!still || performance.now() - start.at > HOLD_MS) return;
    const box = root.current!.getBoundingClientRect();
    if (event.clientX - box.left < box.width / 3) previous();
    else next();
  };
  const cancel = () => {
    press.current = null;
    setHeld(false);
    setDrag(0);
  };

  return (
    <div
      ref={root}
      className={`story ${paused ? 'is-paused' : ''} ${drag ? 'is-dragging' : ''}`}
      style={
        drag
          ? { transform: `translate(-50%, ${drag}px) scale(${Math.max(0.8, 1 - drag / 1600)})` }
          : undefined
      }
      role="dialog"
      aria-modal="true"
      aria-label={`Historia de ${account.name}`}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onContextMenu={(event) => event.preventDefault()}
    >
      <img
        key={story.id}
        className={`story-image ${ready === story.id ? 'is-ready' : ''}`}
        src={photoUrl(story.image)}
        crossOrigin={included ? undefined : 'anonymous'}
        alt={story.alt}
        draggable={false}
        onLoad={() => setReady(story.id)}
        // Una foto rota no debe dejar la historia detenida.
        onError={() => setReady(story.id)}
      />
      {/* Con teclado o lector de pantalla se usan como botones; el dedo lo atiende el panel. */}
      <button
        type="button"
        className="story-tap story-tap--back"
        aria-label="Anterior"
        onClick={(event) => event.detail === 0 && previous()}
      />
      <button
        type="button"
        className="story-tap story-tap--next"
        aria-label="Siguiente"
        onClick={(event) => event.detail === 0 && next()}
      />

      <div className="story-top">
        <div className="story-bars" aria-hidden="true">
          {stories.map((item, index) => (
            <span key={item.id} className={index < position ? 'is-done' : ''}>
              {index === position ? <i onAnimationEnd={next} /> : null}
            </span>
          ))}
        </div>
        <div className="story-head">
          <a href={hrefFor({ name: 'profile', id: account.handle })}>
            <Avatar account={account} size={36} />
            <strong>@{account.handle}</strong>
            <Verified account={account} />
          </a>
          <span onClick={() => !menu && setMenu(true)}>
            {included ? null : (
              <MoreMenu
                what="la historia"
                onClose={() => setMenu(false)}
                report={story.can_delete || account.kind === 'team' ? null : { story_id: story.id }}
                actions={[
                  story.can_delete && {
                    label: 'Borrar historia',
                    confirm: { title: '¿Borrar esta historia?', note: 'No se puede deshacer.' },
                    run: async () => {
                      await deleteStory(story.id, [story.image]);
                      void refreshRings();
                      window.setTimeout(close, 60);
                    },
                  },
                ]}
              />
            )}
          </span>
          <button type="button" aria-label="Cerrar historia" onClick={close}>
            <CloseIcon size={26} />
          </button>
        </div>
      </div>

      <div className="story-foot">
        <p key={story.id}>{story.text}</p>
        {included ? (
          <>
            <button
              type="button"
              aria-pressed={liked}
              aria-label="Me gusta"
              className={liked ? 'is-liked' : ''}
              onClick={() => toggleStoryLike(story.id)}
            >
              <HeartIcon size={30} filled={liked} />
            </button>
            <small>© OpenStreetMap</small>
          </>
        ) : null}
      </div>
    </div>
  );
}
