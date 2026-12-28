import type { Person } from '../lib/social';
import { storyKey } from '../lib/social';
import { useStories } from '../lib/socialState';
import { photoUrl } from '../lib/supabase';
import { VerifiedIcon } from './Icons';

type AvatarProps = {
  account: Pick<Person, 'handle' | 'kind' | 'avatar' | 'story'>;
  size?: number;
  /** Aro de historia: a color si hay una sin ver, gris si ya se vio. */
  ring?: boolean;
};

export function Avatar({ account, size = 32, ring = false }: AvatarProps) {
  const { seen } = useStories();
  const story = ring ? storyKey(account) : null;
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

/** Palomita que entrega Malla a cuentas confirmadas. */
export function Verified({ account, size = 17 }: { account: Pick<Person, 'verified'>; size?: number }) {
  return account.verified ? (
    <span className="verified" role="img" aria-label="Verificada" title="Verificada por Malla">
      <VerifiedIcon size={size} />
    </span>
  ) : null;
}
