-- Malla: cuentas, publicaciones, me gusta, comentarios, seguidos y reportes.
-- Se corre una sola vez en un proyecto nuevo de Supabase (SQL Editor o `supabase db push`).
-- La llave pública de la app no da acceso a nada: lo que se puede hacer lo deciden estas reglas.

create schema private;
grant usage on schema private to authenticated, anon;

-- ---------- Tablas ----------

create table public.profiles (
  id uuid primary key default auth.uid(),
  handle text not null unique check (handle ~ '^[a-z0-9_.]{3,20}$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 160),
  -- 'team' es la cuenta oficial de Malla y no tiene usuario detrás.
  kind text not null default 'person' check (kind in ('person', 'team')),
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  -- Ruta dentro del almacén 'fotos'. Si empieza con '/', es una imagen incluida en la app.
  image text not null unique,
  width int not null check (width between 1 and 8000),
  height int not null check (height between 1 and 8000),
  alt text not null default '' check (char_length(alt) <= 200),
  caption text not null default '' check (char_length(caption) <= 500),
  place text check (char_length(btrim(place)) between 1 and 80),
  link_label text,
  link_href text,
  created_at timestamptz not null default now()
);
create index posts_recent on public.posts (created_at desc);
create index posts_by_author on public.posts (author_id, created_at desc);

create table public.likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index likes_by_user on public.likes (user_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 280),
  created_at timestamptz not null default now()
);
create index comments_by_post on public.comments (post_id, created_at);
create index comments_by_author on public.comments (author_id, created_at);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles on delete cascade,
  followed_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index follows_by_followed on public.follows (followed_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles on delete cascade,
  post_id uuid references public.posts on delete cascade,
  comment_id uuid references public.comments on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 300),
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id) = 1),
  unique (reporter_id, post_id),
  unique (reporter_id, comment_id)
);
create index reports_by_post on public.reports (post_id);
create index reports_by_comment on public.reports (comment_id);

-- Nadie los lee ni los cambia desde la app.
create table private.moderators (user_id uuid primary key);
create table private.bans (user_id uuid primary key, created_at timestamptz not null default now());

-- ---------- Ayudantes ----------

create function private.is_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.moderators where user_id = auth.uid());
$$;

create function private.is_banned(who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.bans where user_id = who);
$$;

create function private.can_write() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and not private.is_banned(auth.uid());
$$;

create function private.owns_post(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts where id = post and author_id = auth.uid());
$$;

-- Tope de fotos por persona: cuida el espacio gratuito.
create function private.can_upload() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_write()
    and exists (select 1 from public.profiles where id = auth.uid())
    and (
      select count(*) from storage.objects
      where bucket_id = 'fotos' and name like auth.uid()::text || '/%'
    ) < 200;
$$;

-- Freno al spam.
create function private.limit_rate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recent int;
begin
  if auth.uid() is null then return new; end if;
  if tg_table_name = 'posts' then
    select count(*) into recent from public.posts
      where author_id = auth.uid() and created_at > now() - interval '1 day';
    if recent >= 20 then raise exception 'limite_publicaciones' using errcode = 'P0001'; end if;
  elsif tg_table_name = 'comments' then
    select count(*) into recent from public.comments
      where author_id = auth.uid() and created_at > now() - interval '1 hour';
    if recent >= 60 then raise exception 'limite_comentarios' using errcode = 'P0001'; end if;
  else
    select count(*) into recent from public.reports
      where reporter_id = auth.uid() and created_at > now() - interval '1 day';
    if recent >= 30 then raise exception 'limite_reportes' using errcode = 'P0001'; end if;
  end if;
  return new;
end;
$$;
create trigger posts_rate before insert on public.posts
  for each row execute function private.limit_rate();
create trigger comments_rate before insert on public.comments
  for each row execute function private.limit_rate();
create trigger reports_rate before insert on public.reports
  for each row execute function private.limit_rate();

-- Si se borra el usuario, se va todo lo que publicó.
create function private.drop_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.profiles where id = old.id;
  return old;
end;
$$;
create trigger drop_profile after delete on auth.users
  for each row execute function private.drop_profile();

-- ---------- Reglas ----------

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.reports enable row level security;
alter table private.moderators enable row level security;
alter table private.bans enable row level security;

create policy "ver perfiles" on public.profiles for select
  using (not private.is_banned(id));
create policy "crear mi perfil" on public.profiles for insert to authenticated
  with check (
    id = (select auth.uid()) and kind = 'person' and (select private.can_write())
    and handle !~ '(malla|admin|soporte|oficial|moderador)'
  );
create policy "editar mi perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid()) and kind = 'person' and (select private.can_write())
    and handle !~ '(malla|admin|soporte|oficial|moderador)'
  );

create policy "ver publicaciones" on public.posts for select
  using (not private.is_banned(author_id));
create policy "publicar" on public.posts for insert to authenticated
  with check (
    author_id = (select auth.uid()) and (select private.can_write())
    and image ~ ('^' || (select auth.uid())::text || '/[a-z0-9-]+\.(webp|jpg)$')
  );
create policy "borrar publicaciones" on public.posts for delete to authenticated
  using (author_id = (select auth.uid()) or (select private.is_moderator()));

create policy "ver mis me gusta" on public.likes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "dar me gusta" on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_write()));
create policy "quitar me gusta" on public.likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "ver comentarios" on public.comments for select
  using (not private.is_banned(author_id));
create policy "comentar" on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()) and (select private.can_write()));
create policy "borrar comentarios" on public.comments for delete to authenticated
  using (
    author_id = (select auth.uid())
    or private.owns_post(post_id)
    or (select private.is_moderator())
  );

create policy "ver a quien sigo" on public.follows for select to authenticated
  using (follower_id = (select auth.uid()));
create policy "seguir" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and (select private.can_write()));
create policy "dejar de seguir" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

create policy "reportar" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and (select private.can_write()));
create policy "ver reportes" on public.reports for select to authenticated
  using ((select private.is_moderator()));
create policy "cerrar reportes" on public.reports for delete to authenticated
  using ((select private.is_moderator()));

-- ---------- Lecturas que usa la app ----------
-- Devuelven solo datos públicos y conteos: nunca quién dio me gusta ni quién sigue a quién.

create function public.feed(
  only_following boolean default false,
  by_author uuid default null,
  only_post uuid default null,
  before timestamptz default null,
  max_rows int default 12
) returns table (
  id uuid, author_id uuid, handle text, name text, kind text,
  image text, width int, height int, alt text, caption text, place text,
  link_label text, link_href text, created_at timestamptz,
  likes bigint, comments bigint, liked boolean
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.author_id, a.handle, a.name, a.kind,
    p.image, p.width, p.height, p.alt, p.caption, p.place,
    p.link_label, p.link_href, p.created_at,
    (select count(*) from public.likes l
      where l.post_id = p.id and not private.is_banned(l.user_id)),
    (select count(*) from public.comments c
      where c.post_id = p.id and not private.is_banned(c.author_id)),
    exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid())
  from public.posts p
  join public.profiles a on a.id = p.author_id
  where not private.is_banned(p.author_id)
    and (by_author is null or p.author_id = by_author)
    and (only_post is null or p.id = only_post)
    and (before is null or p.created_at < before)
    and (
      not only_following
      or p.author_id = auth.uid()
      or p.author_id in (select f.followed_id from public.follows f where f.follower_id = auth.uid())
    )
  order by p.created_at desc
  limit least(greatest(max_rows, 1), 30);
$$;

create function public.post_comments(of_post uuid)
returns table (
  id uuid, author_id uuid, handle text, text text, created_at timestamptz, can_delete boolean
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.author_id, a.handle, c.text, c.created_at,
    coalesce(
      c.author_id = auth.uid() or private.owns_post(of_post) or private.is_moderator(), false
    )
  from public.comments c
  join public.profiles a on a.id = c.author_id
  where c.post_id = of_post and not private.is_banned(c.author_id)
  order by c.created_at
  limit 300;
$$;

create function public.profile_page(of_handle text)
returns table (
  id uuid, handle text, name text, bio text, kind text,
  followers bigint, following bigint, followed boolean
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.bio, a.kind,
    (select count(*) from public.follows f
      where f.followed_id = a.id and not private.is_banned(f.follower_id)),
    (select count(*) from public.follows f
      where f.follower_id = a.id and not private.is_banned(f.followed_id)),
    exists (
      select 1 from public.follows f where f.followed_id = a.id and f.follower_id = auth.uid()
    )
  from public.profiles a
  where a.handle = lower(of_handle) and not private.is_banned(a.id);
$$;

create function public.my_follows()
returns table (id uuid, handle text, name text, kind text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.kind
  from public.follows f
  join public.profiles a on a.id = f.followed_id
  where f.follower_id = auth.uid() and not private.is_banned(a.id)
  order by f.created_at desc
  limit 100;
$$;

create function public.me()
returns table (
  id uuid, handle text, name text, bio text, kind text, is_moderator boolean, is_banned boolean
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.bio, a.kind, private.is_moderator(), private.is_banned(a.id)
  from public.profiles a
  where a.id = auth.uid();
$$;

-- ---------- Moderación y baja ----------

create function public.open_reports()
returns table (
  target uuid, target_type text, post_id uuid, image text, author_id uuid, handle text,
  text text, reasons text[], total bigint
)
language sql stable security definer set search_path = '' as $$
  select coalesce(r.comment_id, r.post_id),
    case when r.comment_id is null then 'post' else 'comment' end,
    p.id, p.image, a.id, a.handle, coalesce(c.text, p.caption),
    array_agg(r.reason order by r.created_at), count(*)
  from public.reports r
  left join public.comments c on c.id = r.comment_id
  join public.posts p on p.id = coalesce(r.post_id, c.post_id)
  join public.profiles a on a.id = coalesce(c.author_id, p.author_id)
  where private.is_moderator() and not private.is_banned(a.id)
  group by r.comment_id, r.post_id, p.id, a.id, c.text
  order by count(*) desc, min(r.created_at)
  limit 100;
$$;

create function public.ban_account(who uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if exists (select 1 from private.moderators where user_id = who) then
    raise exception 'es_moderador' using errcode = '42501';
  end if;
  insert into private.bans (user_id) values (who) on conflict do nothing;
end;
$$;

-- La app borra antes las fotos del almacén; aquí se va la cuenta y todo lo publicado.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------- Permisos ----------
-- Supabase abre todo por omisión: se cierra y se da solo lo necesario.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public;

grant select on public.profiles, public.posts, public.comments to anon, authenticated;
grant select on public.likes, public.follows, public.reports to authenticated;
grant insert (handle, name, bio), update (handle, name, bio) on public.profiles to authenticated;
grant insert (image, width, height, alt, caption, place), delete on public.posts to authenticated;
grant insert (post_id), delete on public.likes to authenticated;
grant insert (post_id, text), delete on public.comments to authenticated;
grant insert (followed_id), delete on public.follows to authenticated;
grant insert (post_id, comment_id, reason), delete on public.reports to authenticated;

grant execute on function private.is_banned(uuid) to anon, authenticated;
grant execute on function private.is_moderator(), private.can_write(), private.can_upload(),
  private.owns_post(uuid) to authenticated;
grant execute on function
  public.feed(boolean, uuid, uuid, timestamptz, int),
  public.post_comments(uuid), public.profile_page(text) to anon, authenticated;
grant execute on function public.my_follows(), public.me(), public.open_reports(),
  public.ban_account(uuid), public.delete_my_account() to authenticated;

-- ---------- Fotos ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 1048576, array['image/webp', 'image/jpeg']);

create policy "subir mis fotos" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.can_upload())
  );
create policy "ver mis fotos" on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_moderator()))
  );
create policy "borrar fotos" on storage.objects for delete to authenticated
  using (
    bucket_id = 'fotos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_moderator()))
  );

-- ---------- La cuenta de Malla ----------

insert into public.profiles (id, handle, name, bio, kind) values (
  '00000000-0000-4000-8000-000000000001', 'malla', 'Malla',
  'Lo que pasa cerca de ti en Tampico, Ciudad Madero y Altamira. Hecha aquí, para la gente de aquí.',
  'team'
);
insert into public.posts
  (id, author_id, image, width, height, alt, caption, place, link_label, link_href, created_at)
values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001',
    '/feed/centro.webp', 900, 1200,
    'Vista del mapa del centro de Tampico con el trazado de una ruta',
    'Las 140 rutas de la zona, ahora con calles y edificios.', 'Centro, Tampico',
    'Ver el mapa de rutas', '#/rutas', now()),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001',
    '/feed/zona.webp', 860, 860,
    'Mapa de Tampico y Ciudad Madero con las rutas destacadas en colores',
    '¿Qué ruta te lleva? Dinos de dónde sales y a dónde vas.', null,
    'Buscar mi ruta', '#/rutas', now() - interval '1 minute'),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000001',
    '/feed/playa.webp', 1280, 640,
    'Vista del mapa hacia la playa Miramar con la ruta 7',
    'Aquí te subes y te bajas donde quieras. La 7 te lleva a la playa.',
    'Playa Miramar, Ciudad Madero',
    'Ver la ruta 7', '#/rutas/ruta-7-tampico-playa-por-boulevard', now() - interval '2 minutes'),
  ('00000000-0000-4000-8000-000000000014', '00000000-0000-4000-8000-000000000001',
    '/feed/altamira.webp', 800, 1200,
    'Vista del mapa del centro de Altamira',
    'Esto apenas empieza. ¿Qué te gustaría encontrar en Malla?', 'Altamira',
    'Ver ideas y próximas actualizaciones', '#/novedades', now() - interval '3 minutes');
