import type { Person } from '../lib/social';
import { storyKey } from '../lib/social';
import { hrefFor } from '../lib/router';
import { setStoryQueue, useRings, useStories } from '../lib/socialState';
import { photoUrl } from '../lib/supabase';
import { VerifiedIcon } from './Icons';

type AvatarProps = {
  account: Pick<Person, 'handle' | 'kind' | 'avatar' | 'story'> & { id?: string };
  size?: number;
  /** Aro de historia: a color si hay una sin ver, gris si ya se vio. */
  ring?: boolean;
};

export function Avatar({ account, size = 32, ring = false }: AvatarProps) {
  const { seen } = useStories();
  const { live } = useRings();
  const story = ring ? (live[account.id ?? ''] ?? storyKey(account)) : null;
  const ringClass = story ? (seen.includes(story) ? 'has-ring is-seen' : 'has-ring') : '';
  // Las páginas son cuadradas: se distinguen de una persona sin leer nada.
  const shape = account.kind === 'page' ? 'is-page' : '';

  return (
    <span
      className={`avatar ${shape} ${ringClass}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {account.avatar ? (
        <img
          src={photoUrl(account.avatar)}
          crossOrigin="anonymous"
          alt=""
          width={size}
          height={size}
          loading="lazy"
        />
      ) : account.kind === 'team' ? (
        <img src="/icon.svg" alt="" width={size} height={size} />
      ) : (
        <span className="avatar-empty" style={{ fontSize: Math.round(size * 0.46) }}>
          {account.handle.replace(/[^a-z0-9]/g, '').charAt(0).toUpperCase() || '·'}
        </span>
      )}
    </span>
  );
}

/** Avatar que se toca: con historia la abre; sin historia lleva al perfil. */
export function AvatarLink({ account, size }: { account: Person; size: number }) {
  const { live } = useRings();
  const hasStory = Boolean(live[account.id] ?? storyKey(account));
  return (
    <a
      className="avatar-link"
      href={hrefFor({ name: hasStory ? 'story' : 'profile', id: account.handle })}
      aria-label={hasStory ? `Ver la historia de @${account.handle}` : `Perfil de @${account.handle}`}
      // Al terminar regresa aquí, sin seguir con las historias de la casita.
      onClick={() => setStoryQueue([])}
    >
      <Avatar account={account} size={size} ring />
    </a>
  );
}

/** Palomita que entrega Malla a cuentas confirmadas. */
export function Verified({ account, size = 17 }: { account: Pick<Person, 'verified'>; size?: number }) {
  return account.verified ? (
    <span className="verified" role="img" aria-label="Verificada" title="Verificada por Malla">
      <VerifiedIcon size={size} />
    </span>
  ) : null;
}
