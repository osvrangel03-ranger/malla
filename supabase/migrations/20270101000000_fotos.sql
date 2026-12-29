-- Malla 0.6.3: ninguna foto se publica sin revisar.
-- Se corre una sola vez, después de 20261231000000_textos.sql. No borra datos.
-- Queda apagado: se enciende con `select private.start_photo_filter();` cuando la función
-- revisar-foto ya tiene su clave y la gente ya tiene la versión 0.6.3.

begin;

create table private.settings (
  one boolean primary key default true check (one),
  photo_filter boolean not null default false
);
insert into private.settings default values;

create table private.photo_checks (
  image text primary key,
  -- 'old': ya estaba antes del filtro. Se queda donde está, pero no sirve para publicar otra vez.
  status text not null check (status in ('ok', 'pending', 'blocked', 'old')),
  reason text not null default '',
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index photo_checks_by_creator on private.photo_checks (created_by, created_at);

-- Publicaciones con foto en espera: ya pasaron las reglas y falta que moderación las vea.
create table private.held (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('posts', 'stories', 'listings', 'profiles')),
  data jsonb not null,
  images text[] not null,
  author_id uuid not null references public.profiles on delete cascade,
  created_by uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
create index held_by_creator on private.held (created_by);
alter table private.settings enable row level security;
alter table private.photo_checks enable row level security;
alter table private.held enable row level security;

-- ---------- Lo que usa la función revisar-foto ----------

/* Aparta la foto para revisarla. Regresa 'new' o lo que ya se sabía de ella. */
create function public.begin_photo_check(photo text, who uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  known text;
begin
  if photo !~ ('^' || who::text || '/[a-z0-9-]+\.(webp|jpg)$')
    or not exists (select 1 from storage.objects where bucket_id = 'fotos' and name = photo) then
    raise exception 'foto_invalida' using errcode = 'P0001';
  end if;
  select status into known from private.photo_checks where image = photo;
  if known is not null then return known; end if;
  if (select count(*) from private.photo_checks
      where created_by = who and created_at > now() - interval '1 day') >= 80 then
    raise exception 'limite_fotos' using errcode = 'P0001';
  end if;
  insert into private.photo_checks (image, status, created_by) values (photo, 'pending', who)
    on conflict do nothing;
  if not found then return 'pending'; end if;
  return 'new';
end;
$$;

create function public.save_photo_check(photo text, result text, why text) returns void
language sql security definer set search_path = '' as $$
  update private.photo_checks set status = result, reason = left(why, 200)
  where image = photo and status = 'pending';
$$;

-- ---------- Solo se publica lo revisado ----------

create function private.photos_state(images text[]) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when bool_or(c.status = 'blocked') then 'blocked'
    when bool_or(c.status is null or c.status = 'old') then 'missing'
    when bool_or(c.status = 'pending') then 'pending'
    else 'ok' end
  from unnest(images) i left join private.photo_checks c on c.image = i
  where i is not null;
$$;

create function private.images_of(kind text, data jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when kind = 'listings' then array(select jsonb_array_elements_text(data -> 'images'))
    when kind = 'profiles' then array_remove(array[data ->> 'avatar'], null)
    else array_remove(array[data ->> 'image'], null) end;
$$;

create function private.hold(kind text, data jsonb, author uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from private.held where created_by = auth.uid()) >= 5 then
    raise exception 'limite_espera' using errcode = 'P0001';
  end if;
  insert into private.held (kind, data, images, author_id, created_by)
    values (hold.kind, hold.data, private.images_of(hold.kind, hold.data), author, auth.uid());
end;
$$;

create function private.check_photos() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  state text;
begin
  if auth.uid() is null or not (select photo_filter from private.settings) then return new; end if;
  state := private.photos_state(private.images_of(tg_table_name::text, to_jsonb(new)));
  if state = 'blocked' then
    raise exception 'foto_no_permitida' using errcode = 'P0001';
  elsif state = 'missing' then
    raise exception 'foto_sin_revisar' using errcode = 'P0001';
  elsif state = 'pending' and tg_table_name = 'profiles' then
    -- Se guarda lo demás; la foto anterior se queda hasta que se decida.
    if tg_op = 'INSERT' then raise exception 'foto_sin_revisar' using errcode = 'P0001'; end if;
    -- Solo con permiso sobre el perfil: las reglas de la tabla ya filtraron la fila.
    delete from private.held where kind = 'profiles' and author_id = new.id;
    perform private.hold('profiles', jsonb_build_object('avatar', new.avatar), new.id);
    new.avatar := old.avatar;
  end if;
  return new;
end;
$$;
create trigger check_photos before insert on public.posts
  for each row execute function private.check_photos();
create trigger check_photos before insert on public.stories
  for each row execute function private.check_photos();
create trigger check_photos before insert on public.listings
  for each row execute function private.check_photos();
create trigger check_photos_new before insert on public.profiles
  for each row when (new.avatar is not null) execute function private.check_photos();
create trigger check_photos before update of avatar on public.profiles
  for each row when (new.avatar is not null and new.avatar is distinct from old.avatar)
  execute function private.check_photos();

/* Va después de insertar: así ya se revisaron permisos y medidas antes de apartarla. */
create function private.hold_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  data jsonb := to_jsonb(new);
begin
  if auth.uid() is null or not (select photo_filter from private.settings)
    or private.photos_state(private.images_of(tg_table_name::text, data)) is distinct from 'pending' then
    return null;
  end if;
  perform private.hold(tg_table_name::text, data,
    coalesce(data ->> 'author_id', data ->> 'seller_id')::uuid);
  execute format('delete from public.%I where id = $1', tg_table_name) using new.id;
  return null;
end;
$$;
create trigger hold_row after insert on public.posts
  for each row execute function private.hold_row();
create trigger hold_row after insert on public.stories
  for each row execute function private.hold_row();
create trigger hold_row after insert on public.listings
  for each row execute function private.hold_row();

-- ---------- Una ruta ya usada no se vuelve a subir con otra foto ----------

create function private.new_photo(image text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from private.photo_checks c where c.image = new_photo.image);
$$;
drop policy "subir mis fotos" on storage.objects;
create policy "subir mis fotos" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.can_upload())
    and private.new_photo(name)
  );

create function private.start_photo_filter() returns void
language sql security definer set search_path = '' as $$
  insert into private.photo_checks (image, status)
    select name, 'old' from storage.objects where bucket_id = 'fotos'
    on conflict do nothing;
  update private.settings set photo_filter = true;
$$;

-- ---------- Moderación decide lo que quedó en espera ----------

create function public.held_photos()
returns table (id uuid, kind text, handle text, text text, images text[], created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query
    select h.id, h.kind, a.handle,
      coalesce(h.data ->> 'caption', h.data ->> 'title', h.data ->> 'text', ''), h.images, h.created_at
    from private.held h join public.profiles a on a.id = h.author_id
    where not private.is_banned(h.created_by)
    order by h.created_at limit 100;
end;
$$;

/* Regresa las fotos que hay que borrar del almacén. */
create function public.decide_photo(held uuid, approve boolean) returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  item private.held;
  claim text := coalesce(current_setting('request.jwt.claim.sub', true), '');
  claims text := coalesce(current_setting('request.jwt.claims', true), '');
  old_avatar text;
begin
  if not private.is_moderator() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  delete from private.held h where h.id = decide_photo.held returning * into item;
  if item.id is null then return; end if;
  update private.photo_checks set status = case when approve then 'ok' else 'blocked' end,
    reason = 'Lo decidió moderación' where image = any(item.images);
  if not approve then return query select unnest(item.images); return; end if;

  -- Los topes por persona ya se contaron cuando la mandó; no son de quien aprueba.
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  item.data := item.data || jsonb_build_object('created_at', now());
  if item.kind = 'posts' then
    insert into public.posts select * from jsonb_populate_record(null::public.posts, item.data);
  elsif item.kind = 'stories' then
    insert into public.stories select * from jsonb_populate_record(null::public.stories, item.data);
  elsif item.kind = 'listings' then
    insert into public.listings select * from jsonb_populate_record(null::public.listings, item.data);
  else
    select avatar into old_avatar from public.profiles where id = item.author_id;
    update public.profiles set avatar = item.data ->> 'avatar' where id = item.author_id;
    if old_avatar is not null then return next old_avatar; end if;
  end if;
  perform set_config('request.jwt.claim.sub', claim, true), set_config('request.jwt.claims', claims, true);
end;
$$;

create or replace function public.me()
returns table (
  id uuid, handle text, name text, bio text, kind text, is_moderator boolean, is_banned boolean,
  avatar text, verified boolean, unread bigint, pending bigint
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.bio, a.kind, private.is_moderator(), private.is_banned(a.id),
    a.avatar, a.verified,
    (select count(*) from private.messages m
      where m.user_id = a.id and m.from_team and not m.read),
    -- Para moderación: mensajes sin leer, reportes abiertos y fotos en espera.
    case when private.is_moderator() then
      (select count(*) from private.messages m where not m.from_team and not m.read)
      + (select count(*) from public.reports)
      + (select count(*) from private.held)
    else 0 end
  from public.profiles a
  where a.id = auth.uid();
$$;

revoke all on function private.photos_state(text[]), private.images_of(text, jsonb),
  private.hold(text, jsonb, uuid), private.check_photos(), private.hold_row(),
  private.new_photo(text), private.start_photo_filter() from public;
grant execute on function private.new_photo(text) to authenticated;
revoke all on function public.begin_photo_check(text, uuid), public.save_photo_check(text, text, text),
  public.held_photos(), public.decide_photo(uuid, boolean) from public, anon, authenticated;
grant execute on function public.held_photos(), public.decide_photo(uuid, boolean) to authenticated;
grant execute on function public.begin_photo_check(text, uuid),
  public.save_photo_check(text, text, text) to service_role;

commit;
