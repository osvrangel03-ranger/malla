import type { Account } from '../lib/social';
import { STORIES } from '../lib/social';
import { useSocial } from '../lib/socialState';
import { GroupsIcon, ProfileIcon } from './Icons';

type AvatarProps = {
  account: Account;
  size?: number;
  /** Aro de historia: a color si hay una sin ver, gris si ya se vio. */
  ring?: boolean;
};

export function Avatar({ account, size = 32, ring = false }: AvatarProps) {
  const { seen } = useSocial();
  const hasStory = ring && Boolean(STORIES[account.id]);
  const ringClass = hasStory ? (seen.includes(account.id) ? 'has-ring is-seen' : 'has-ring') : '';
  const Placeholder = account.kind === 'group' ? GroupsIcon : ProfileIcon;

  return (
    <span className={`avatar ${ringClass}`} style={{ width: size, height: size }} aria-hidden="true">
      {account.kind === 'team' ? (
        <img src="/icon.svg" alt="" width={size} height={size} />
      ) : (
        <span className="avatar-empty">
          <Placeholder size={Math.round(size * 0.56)} />
        </span>
      )}
    </span>
  );
}
