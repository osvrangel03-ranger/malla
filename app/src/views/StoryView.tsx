import { useEffect, useRef, useState } from 'react';
import type { Person, Story } from '../lib/social';
import { markSeen, toggleStoryLike, useStories } from '../lib/socialState';
import { goBack, hrefFor } from '../lib/router';
import { Avatar } from '../components/Avatar';
import { CloseIcon, HeartIcon } from '../components/Icons';

const HOLD_MS = 300;

export function StoryView({ account, stories }: { account: Person; stories: Story[] }) {
  const { likes } = useStories();
  const [position, setPosition] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef(0);
  const story = stories[position]!;
  const liked = likes.includes(story.id);

  const close = () => goBack({ name: 'profile', id: account.handle });
  const next = () => {
    if (position < stories.length - 1) setPosition(position + 1);
    else close();
  };
  const previous = () => setPosition(Math.max(0, position - 1));

  useEffect(() => markSeen(account.handle), [account.handle]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowRight') next();
      if (event.key === 'ArrowLeft') previous();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Mantener presionado pausa; un toque corto avanza o regresa.
  const press = () => {
    pressedAt.current = performance.now();
    setPaused(true);
  };
  const tap = (action: () => void) => () => {
    if (performance.now() - pressedAt.current < HOLD_MS || pressedAt.current === 0) action();
    pressedAt.current = 0;
  };

  return (
    <div
      className={`story ${paused ? 'is-paused' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Historia de ${account.name}`}
      onPointerDown={press}
      onPointerUp={() => setPaused(false)}
      onPointerCancel={() => setPaused(false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <img className="story-image" src={story.image} alt={story.alt} draggable={false} />
      <button type="button" className="story-tap story-tap--back" aria-label="Anterior" onClick={tap(previous)} />
      <button type="button" className="story-tap story-tap--next" aria-label="Siguiente" onClick={tap(next)} />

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
          </a>
          <button type="button" aria-label="Cerrar historia" onClick={close}>
            <CloseIcon size={26} />
          </button>
        </div>
      </div>

      <div className="story-foot">
        <p>{story.text}</p>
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
      </div>
    </div>
  );
}
