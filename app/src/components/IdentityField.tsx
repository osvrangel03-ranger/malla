import type { Me } from '../lib/api';
import type { Person } from '../lib/social';
import { useSession } from '../lib/session';
import { Avatar } from './Avatar';

type IdentityFieldProps = { me: Me; value: string; onChange: (id: string) => void; label?: string };

/** A nombre de quién se publica: yo o una de mis páginas. Sin páginas no aparece. */
export function IdentityField({ me, value, onChange, label = 'Publicar como' }: IdentityFieldProps) {
  const { pages } = useSession();
  if (!pages.length) return null;
  return (
    <fieldset className="identity">
      <legend>{label}</legend>
      <div>
        {[me, ...pages].map((account: Person) => (
          <label key={account.id} className={account.id === value ? 'is-active' : ''}>
            <input
              type="radio"
              name="identidad"
              className="sr-only"
              checked={account.id === value}
              onChange={() => onChange(account.id)}
            />
            <Avatar account={account} size={28} />
            {account.id === me.id ? 'Tú' : account.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** La cuenta con la que se abre una pantalla de publicar, si de verdad es suya. */
export function pickIdentity(me: Me, pages: Person[], handle?: string): string {
  return pages.find((page) => page.handle === handle)?.id ?? me.id;
}
