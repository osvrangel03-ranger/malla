import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Count } from '../components/Count';
import { createGroup, deleteGroup, getGroup, getGroups, setMember, updateGroup } from '../lib/api';
import type { Group } from '../lib/social';
import { resetPosts } from '../lib/posts';
import { requireMe, useSession } from '../lib/session';
import { explain } from '../lib/supabase';
import { formatNumber } from '../lib/format';
import { goBack, hrefFor } from '../lib/router';
import { publishInGroup } from './PublishView';
import { ChevronRightIcon, GroupIcon, PlusIcon, SearchIcon } from '../components/Icons';
import { MoreMenu } from '../components/MoreMenu';
import { PlaceField } from '../components/PlaceField';
import { PostList } from '../components/PostList';
import { EmptyState, ErrorState, LoadingBlock, Missing } from '../components/ui';

const membersText = (total: number) =>
  `${formatNumber(total)} ${total === 1 ? 'miembro' : 'miembros'}`;

export function GroupsView() {
  const { me } = useSession();
  const meId = me?.id;
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setGroups(await getGroups(query.trim() || undefined));
    } catch (cause) {
      setError(explain(cause));
    }
  }, [query, meId]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), query ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [load, query]);

  const section = (title: string, items: Group[]) =>
    items.length ? (
      <section className="section">
        <h2 className="list-title">{title}</h2>
        <ul className="row-list">
          {items.map((group) => (
            <li key={group.id}>
              <a href={hrefFor({ name: 'group', id: group.id })}>
                <span className="row-icon">
                  <GroupIcon size={24} />
                </span>
                <span className="row-text">
                  <strong>{group.name}</strong>
                  <small>
                    {[group.place, membersText(group.members)].filter(Boolean).join(' · ')}
                  </small>
                </span>
                <ChevronRightIcon size={18} />
              </a>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <div className="view">
      <h1 className="sr-only">Grupos</h1>
      <div className="search-shell">
        <SearchIcon size={20} />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar un grupo o colonia"
          aria-label="Buscar un grupo o colonia"
          autoComplete="off"
        />
      </div>
      <a className="button button-primary button-wide section-button" href={hrefFor({ name: 'newGroup' })}>
        <PlusIcon size={20} />
        Crear grupo
      </a>
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !groups ? (
        <LoadingBlock lines={3} />
      ) : groups.length === 0 ? (
        <EmptyState
          title={query ? 'No hay un grupo así' : 'Todavía no hay grupos'}
          text="Crea el de tu colonia, tu equipo o tu escuela."
        />
      ) : (
        <>
          {section('Tus grupos', groups.filter((group) => group.joined))}
          {section('En tu zona', groups.filter((group) => !group.joined))}
        </>
      )}
    </div>
  );
}

function useGroup(id: string) {
  const { me } = useSession();
  const meId = me?.id;
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try {
      setGroup(await getGroup(id));
    } catch (cause) {
      setError(explain(cause));
    }
  }, [id, meId]);
  useEffect(() => void load(), [load]);
  const pending = error ? (
    <div className="view">
      <ErrorState message={error} onRetry={() => void load()} />
    </div>
  ) : group === null ? (
    <Missing />
  ) : (
    <div className="view">
      <LoadingBlock lines={4} />
    </div>
  );
  return { group, load, pending };
}

export function GroupView({ id }: { id: string }) {
  const { group, load, pending } = useGroup(id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!group) return pending;

  const toggle = async () => {
    if (!requireMe()) return;
    setBusy(true);
    setError('');
    try {
      await setMember(group.id, !group.joined);
      resetPosts();
      await load();
    } catch (cause) {
      setError(explain(cause));
    }
    setBusy(false);
  };

  return (
    <div className="profile-view">
      <div className="group-head">
        <span className="row-icon">
          <GroupIcon size={30} />
        </span>
        <div>
          <h1>{group.name}</h1>
          <p>{[group.place, membersText(group.members)].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {group.about ? <p className="group-about">{group.about}</p> : null}
      <div className="profile-actions">
        {group.joined ? (
          <a className="button button-primary" href={publishInGroup(group.id)}>
            <PlusIcon size={20} />
            Publicar
          </a>
        ) : (
          <button type="button" className="button button-primary" disabled={busy} onClick={() => void toggle()}>
            Unirme
          </button>
        )}
        <MoreMenu
          what="el grupo"
          report={group.mine ? null : { group_id: group.id }}
          actions={[
            group.mine && {
              label: 'Editar grupo',
              run: () => {
                window.location.hash = hrefFor({ name: 'editGroup', id: group.id });
              },
            },
            group.joined && !group.mine && { label: 'Salir del grupo', run: toggle },
            group.can_delete && {
              label: 'Borrar grupo',
              confirm: {
                title: `¿Borrar ${group.name}?`,
                note: 'Se borran también todas sus publicaciones. No se puede deshacer.',
              },
              run: async () => {
                await deleteGroup(group.id);
                resetPosts();
                window.setTimeout(() => goBack({ name: 'groups' }), 60);
              },
            },
          ]}
        />
      </div>
      {error ? (
        <p className="form-error group-about" role="alert">
          {error}
        </p>
      ) : null}
      <div className="profile-posts">
        <PostList
          listKey={`group:${group.id}`}
          query={{ in_group: group.id }}
          inGroup
          empty={
            <EmptyState
              title="Todavía no hay publicaciones"
              text={group.joined ? 'Saluda y cuenta de qué va el grupo.' : 'Únete para publicar.'}
            />
          }
        />
      </div>
    </div>
  );
}

export function EditGroupView({ id }: { id: string }) {
  const { group, pending } = useGroup(id);
  if (!group) return pending;
  return group.mine ? <GroupForm group={group} /> : <Missing />;
}

/** Sin `group` crea uno nuevo. */
export function GroupForm({ group }: { group?: Group }) {
  const [name, setName] = useState(group?.name ?? '');
  const [about, setAbout] = useState(group?.about ?? '');
  const [place, setPlace] = useState(group?.place ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const draft = { name: name.trim(), about: about.trim(), place: place.trim() || null };
      if (group) {
        await updateGroup(group.id, draft);
        goBack({ name: 'group', id: group.id });
      } else {
        const id = await createGroup(draft);
        window.location.replace(hrefFor({ name: 'group', id }));
      }
    } catch (cause) {
      setError(explain(cause));
      setBusy(false);
    }
  };

  return (
    <form className="view form form-view" onSubmit={(event) => void handleSubmit(event)}>
      <label>
        Nombre del grupo
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={3}
          maxLength={60}
          placeholder="Vecinos de la colonia..."
          autoComplete="off"
        />
      </label>
      <label>
        De qué va (opcional)
        <textarea value={about} onChange={(event) => setAbout(event.target.value)} maxLength={300} rows={3} />
        <Count value={about} max={300} />
      </label>
      <PlaceField label="Colonia o ciudad (opcional)" value={place} onChange={setPlace} />
      <p className="small-muted">
        Cualquiera puede ver el grupo y unirse. Solo los miembros publican, y tú puedes borrar lo que
        no vaya con el grupo.
      </p>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="button button-primary" disabled={busy}>
        {busy ? 'Guardando…' : group ? 'Guardar' : 'Crear grupo'}
      </button>
    </form>
  );
}
