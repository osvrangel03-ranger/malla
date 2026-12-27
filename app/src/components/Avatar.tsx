import type { Person } from '../lib/social';
import { STORIES } from '../lib/social';
import { useStories } from '../lib/socialState';

type AvatarProps = {
  account: Pick<Person, 'handle' | 'kind'>;
  size?: number;
  /** Aro de historia: a color si hay una sin ver, gris si ya se vio. */
  ring?: boolean;
};

export function Avatar({ account, size = 32, ring = false }: AvatarProps) {
  const { seen } = useStories();
  const hasStory = ring && Boolean(STORIES[account.handle]);
  const ringClass = hasStory ? (seen.includes(account.handle) ? 'has-ring is-seen' : 'has-ring') : '';

  return (
    <span className={`avatar ${ringClass}`} style={{ width: size, height: size }} aria-hidden="true">
      {account.kind === 'team' ? (
        <img src="/icon.svg" alt="" width={size} height={size} />
      ) : (
        <span className="avatar-empty" style={{ fontSize: Math.round(size * 0.46) }}>
          {account.handle.replace(/[^a-z0-9]/g, '').charAt(0).toUpperCase() || '·'}
        </span>
      )}
    </span>
  );
}
