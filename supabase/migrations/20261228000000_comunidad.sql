-- Malla 0.5: páginas, verificados, grupos, historias, marketplace, buzón y pioneros.
-- Se corre una sola vez, después de 20261227000000_malla.sql. No borra datos y la app 0.4 sigue
-- funcionando con ella.

begin;

-- ---------- Ayudantes de texto ----------

/* Sin mayúsculas ni acentos, para comparar y buscar. */
create function private.plain(value text) returns text
language sql immutable set search_path = '' as $$
  select lower(translate(btrim(value), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'));
$$;

-- ---------- Perfiles y páginas ----------
-- 'person': una persona. 'page': negocio, colonia o proyecto; la maneja owner_id.
-- 'team': la página de Malla; la maneja quien modera.

alter table public.profiles drop constraint profiles_kind_check;
alter table public.profiles
  add constraint profiles_kind_check check (kind in ('person', 'page', 'team')),
  add column owner_id uuid references public.profiles on delete cascade,
  add column verified boolean not null default false,
  add column avatar text,
  add column category text check (char_length(btrim(category)) between 1 and 40),
  add column place text check (char_length(btrim(place)) between 1 and 80),
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180),
  add column phone text check (phone ~ '^[0-9]{10}$'),
  add constraint page_has_owner check ((kind = 'page') = (owner_id is not null));
create index profiles_by_owner on public.profiles (owner_id) where owner_id is not null;
update public.profiles set verified = true, category = 'Página oficial' where kind = 'team';

-- ---------- Grupos ----------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  -- Si quien lo creó borra su cuenta, el grupo sigue y lo cuida moderación.
  owner_id uuid references public.profiles on delete set null,
  name text not null check (char_length(btrim(name)) between 3 and 60),
  about text not null default '' check (char_length(about) <= 300),
  place text check (char_length(btrim(place)) between 1 and 80),
  created_at timestamptz not null default now()
);
create index groups_by_owner on public.groups (owner_id);
create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_by_user on public.group_members (user_id);

-- ---------- Publicaciones ----------
-- created_by es la persona detrás de lo que publica una página. Nunca se muestra.

alter table public.posts
  add column created_by uuid default auth.uid() references public.profiles on delete cascade,
  add column group_id uuid references public.groups on delete cascade,
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180),
  alter column image drop not null,
  alter column width drop not null,
  alter column height drop not null,
  -- Solo en los grupos se puede publicar texto sin foto.
  add constraint post_has_content check (
    (image is not null and width is not null and height is not null)
    or (group_id is not null and image is null and btrim(caption) <> '')
  ),
  add constraint point_has_place check (num_nonnulls(lat, lng) = 0 or (num_nonnulls(lat, lng) = 2 and place is not null));
update public.posts p set created_by = p.author_id
  from public.profiles a where a.id = p.author_id and a.kind = 'person';
create index posts_by_group on public.posts (group_id, created_at desc) where group_id is not null;
create index posts_by_creator on public.posts (created_by, created_at);

-- ---------- Historias ----------

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles on delete cascade,
  image text not null unique,
  text text not null default '' check (char_length(text) <= 120),
  created_at timestamptz not null default now()
);
create index stories_by_author on public.stories (author_id, created_at);
create index stories_by_creator on public.stories (created_by, created_at);

-- ---------- Marketplace ----------

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 80),
  -- Pesos. 0 es gratis.
  price int not null check (price between 0 and 99999999),
  category text not null check (category in (
    'vehiculos', 'inmuebles', 'electronica', 'hogar', 'ropa', 'herramientas',
    'infantil', 'deportes', 'comida', 'servicios', 'otros'
  )),
  condition text check (condition in ('nuevo', 'como_nuevo', 'usado')),
  description text not null default '' check (char_length(description) <= 1000),
  images text[] not null check (cardinality(images) between 1 and 4),
  place text not null check (char_length(btrim(place)) between 1 and 80),
  phone text check (phone ~ '^[0-9]{10}$'),
  sold boolean not null default false,
  created_at timestamptz not null default now()
);
create index listings_recent on public.listings (created_at desc);
create index listings_by_seller on public.listings (seller_id, created_at desc);
create index listings_by_creator on public.listings (created_by, created_at);
create table public.saves (
  listing_id uuid not null references public.listings on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (listing_id, user_id)
);
create index saves_by_user on public.saves (user_id);

-- Los comentarios también sirven como preguntas públicas al vendedor.
alter table public.comments
  add column created_by uuid default auth.uid() references public.profiles on delete cascade,
  add column listing_id uuid references public.listings on delete cascade,
  alter column post_id drop not null,
  add constraint comment_target check (num_nonnulls(post_id, listing_id) = 1);
update public.comments set created_by = author_id;
create index comments_by_listing on public.comments (listing_id, created_at) where listing_id is not null;
create index comments_by_creator on public.comments (created_by, created_at);

-- ---------- Reportes ----------

alter table public.reports drop constraint reports_check;
alter table public.reports
  add column listing_id uuid references public.listings on delete cascade,
  add column story_id uuid references public.stories on delete cascade,
  add column profile_id uuid references public.profiles on delete cascade,
  add column group_id uuid references public.groups on delete cascade,
  add constraint reports_check
    check (num_nonnulls(post_id, comment_id, listing_id, story_id, profile_id, group_id) = 1),
  add unique (reporter_id, listing_id),
  add unique (reporter_id, story_id),
  add unique (reporter_id, profile_id),
  add unique (reporter_id, group_id);
create index reports_by_listing on public.reports (listing_id);
create index reports_by_story on public.reports (story_id);
create index reports_by_profile on public.reports (profile_id);
create index reports_by_group on public.reports (group_id);

-- ---------- Buzón y pioneros ----------
-- Una sola conversación por persona, siempre con Malla. La app nunca lee estas tablas directo.

create table private.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  from_team boolean not null,
  text text not null check (char_length(btrim(text)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read boolean not null default false
);
create index messages_by_user on private.messages (user_id, created_at);
create table private.pioneers (
  user_id uuid primary key references public.profiles on delete cascade,
  city text not null check (char_length(btrim(city)) between 2 and 60),
  state text not null check (char_length(btrim(state)) between 2 and 40),
  created_at timestamptz not null default now()
);
alter table private.messages enable row level security;
alter table private.pioneers enable row level security;

-- ---------- Ayudantes de permisos ----------

/* ¿Puedo actuar como esta cuenta? La mía, mis páginas y, si modero, la de Malla. */
create function private.acts_as(account uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(account = auth.uid(), false) or exists (
    select 1 from public.profiles
    where id = account
      and (owner_id = auth.uid() or (kind = 'team' and private.is_moderator()))
  );
$$;

/* Suspender a una persona también oculta sus páginas. */
create or replace function private.is_banned(who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.bans b
    where b.user_id = who
      or b.user_id = (select p.owner_id from public.profiles p where p.id = who)
  );
$$;

create function private.is_member(of_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members where group_id = of_group and user_id = auth.uid()
  );
$$;

create function private.runs_group(of_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups where id = of_group and owner_id = auth.uid());
$$;

create or replace function private.owns_post(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.posts
    where id = post and (private.acts_as(author_id) or private.runs_group(group_id))
  );
$$;

create function private.owns_listing(listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where id = listing and private.acts_as(seller_id));
$$;

/* La historia más nueva que sigue viva: la app la usa para saber si ya se vio. */
create function private.last_story(of_account uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.stories
  where author_id = of_account and created_at > now() - interval '1 day'
  order by created_at desc limit 1;
$$;

/* Una foto propia recién subida, no la de alguien más. */
create function private.my_photo(image text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(image ~ ('^' || auth.uid()::text || '/[a-z0-9-]+\.(webp|jpg)$'), false);
$$;

create function private.my_photos(images text[]) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(bool_and(private.my_photo(i)), false) from unnest(images) i;
$$;

-- Se cuenta por persona, aunque publique desde varias páginas.
create or replace function private.limit_rate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  recent int;
begin
  if me is null then return new; end if;
  if tg_table_name = 'posts' then
    select count(*) into recent from public.posts
      where created_by = me and created_at > now() - interval '1 day';
    if recent >= 20 then raise exception 'limite_publicaciones' using errcode = 'P0001'; end if;
  elsif tg_table_name = 'comments' then
    select count(*) into recent from public.comments
      where created_by = me and created_at > now() - interval '1 hour';
    if recent >= 60 then raise exception 'limite_comentarios' using errcode = 'P0001'; end if;
  elsif tg_table_name = 'stories' then
    select count(*) into recent from public.stories
      where created_by = me and created_at > now() - interval '1 day';
    if recent >= 10 then raise exception 'limite_historias' using errcode = 'P0001'; end if;
  elsif tg_table_name = 'listings' then
    select count(*) into recent from public.listings
      where created_by = me and created_at > now() - interval '1 day';
    if recent >= 10 then raise exception 'limite_articulos' using errcode = 'P0001'; end if;
  else
    select count(*) into recent from public.reports
      where reporter_id = me and created_at > now() - interval '1 day';
    if recent >= 30 then raise exception 'limite_reportes' using errcode = 'P0001'; end if;
  end if;
  return new;
end;
$$;
create trigger stories_rate before insert on public.stories
  for each row execute function private.limit_rate();
create trigger listings_rate before insert on public.listings
  for each row execute function private.limit_rate();

-- ---------- Reglas ----------

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.stories enable row level security;
alter table public.listings enable row level security;
alter table public.saves enable row level security;

drop policy "crear mi perfil" on public.profiles;
drop policy "editar mi perfil" on public.profiles;
create policy "crear mi perfil" on public.profiles for insert to authenticated
  with check (
    id = (select auth.uid()) and kind = 'person' and (select private.can_write())
    and handle !~ '(malla|admin|soporte|oficial|moderador)'
    and (avatar is null or private.my_photo(avatar))
  );
create policy "editar mi perfil y mis paginas" on public.profiles for update to authenticated
  using (private.acts_as(id))
  with check (
    private.acts_as(id) and (select private.can_write())
    and case when kind = 'team' then handle = 'malla'
      else handle !~ '(malla|admin|soporte|oficial|moderador)' end
    and (kind <> 'person' or num_nonnulls(category, place, lat, lng, phone) = 0)
    and (avatar is null or private.my_photo(avatar))
  );

drop policy "publicar" on public.posts;
drop policy "borrar publicaciones" on public.posts;
create policy "publicar" on public.posts for insert to authenticated
  with check (
    private.acts_as(author_id) and created_by = (select auth.uid())
    and (select private.can_write())
    and (image is null or private.my_photo(image))
    and (group_id is null or private.is_member(group_id))
  );
create policy "borrar publicaciones" on public.posts for delete to authenticated
  using (
    private.acts_as(author_id) or private.runs_group(group_id) or (select private.is_moderator())
  );

drop policy "comentar" on public.comments;
drop policy "borrar comentarios" on public.comments;
create policy "comentar" on public.comments for insert to authenticated
  with check (
    private.acts_as(author_id) and created_by = (select auth.uid())
    and (select private.can_write())
  );
create policy "borrar comentarios" on public.comments for delete to authenticated
  using (
    private.acts_as(author_id) or private.owns_post(post_id) or private.owns_listing(listing_id)
    or (select private.is_moderator())
  );

create policy "ver grupos" on public.groups for select
  using (owner_id is null or not private.is_banned(owner_id));
create policy "editar mi grupo" on public.groups for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and (select private.can_write()));
create policy "borrar grupos" on public.groups for delete to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_moderator()));
create policy "ver mis grupos" on public.group_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy "unirme" on public.group_members for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_write()));
create policy "salirme" on public.group_members for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "ver historias" on public.stories for select
  using (not private.is_banned(author_id));
create policy "subir historia" on public.stories for insert to authenticated
  with check (
    private.acts_as(author_id) and created_by = (select auth.uid())
    and (select private.can_write()) and private.my_photo(image)
  );
create policy "borrar historias" on public.stories for delete to authenticated
  using (private.acts_as(author_id) or (select private.is_moderator()));

create policy "ver articulos" on public.listings for select
  using (not private.is_banned(seller_id));
create policy "vender" on public.listings for insert to authenticated
  with check (
    private.acts_as(seller_id) and created_by = (select auth.uid())
    and (select private.can_write()) and private.my_photos(images)
  );
create policy "editar mis articulos" on public.listings for update to authenticated
  using (private.acts_as(seller_id))
  with check (private.acts_as(seller_id) and (select private.can_write()));
create policy "borrar articulos" on public.listings for delete to authenticated
  using (private.acts_as(seller_id) or (select private.is_moderator()));
create policy "ver guardados" on public.saves for select to authenticated
  using (user_id = (select auth.uid()));
create policy "guardar" on public.saves for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.can_write()));
create policy "quitar guardado" on public.saves for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- Lecturas ----------

drop function public.feed(boolean, uuid, uuid, timestamptz, int);
create function public.feed(
  only_following boolean default false,
  by_author uuid default null,
  only_post uuid default null,
  before timestamptz default null,
  max_rows int default 12,
  in_group uuid default null
) returns table (
  id uuid, author_id uuid, handle text, name text, kind text,
  image text, width int, height int, alt text, caption text, place text,
  link_label text, link_href text, created_at timestamptz,
  likes bigint, comments bigint, liked boolean,
  avatar text, verified boolean, lat double precision, lng double precision,
  group_id uuid, group_name text, mine boolean, can_delete boolean
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.author_id, a.handle, a.name, a.kind,
    p.image, p.width, p.height, p.alt, p.caption, p.place,
    p.link_label, p.link_href, p.created_at,
    (select count(*) from public.likes l
      where l.post_id = p.id and not private.is_banned(l.user_id)),
    (select count(*) from public.comments c
      where c.post_id = p.id and not private.is_banned(c.author_id)),
    exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()),
    a.avatar, a.verified, p.lat, p.lng, p.group_id, g.name,
    private.acts_as(p.author_id),
    private.acts_as(p.author_id) or private.runs_group(p.group_id) or private.is_moderator()
  from public.posts p
  join public.profiles a on a.id = p.author_id
  left join public.groups g on g.id = p.group_id
  where not private.is_banned(p.author_id)
    and (g.owner_id is null or not private.is_banned(g.owner_id))
    and (by_author is null or p.author_id = by_author)
    and (only_post is null or p.id = only_post)
    and (before is null or p.created_at < before)
    and (in_group is null or p.group_id = in_group)
    -- Lo de un grupo se ve en el grupo y en la casita de sus miembros.
    and (
      p.group_id is null or only_post is not null or in_group is not null
      or (only_following and private.is_member(p.group_id))
    )
    and (
      not only_following
      or p.group_id is not null
      or private.acts_as(p.author_id)
      or p.author_id in (select f.followed_id from public.follows f where f.follower_id = auth.uid())
    )
  order by p.created_at desc
  limit least(greatest(max_rows, 1), 30);
$$;

drop function public.post_comments(uuid);
create function public.post_comments(of_post uuid default null, of_listing uuid default null)
returns table (
  id uuid, author_id uuid, handle text, text text, created_at timestamptz, can_delete boolean,
  kind text, avatar text, verified boolean
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.author_id, a.handle, c.text, c.created_at,
    private.acts_as(c.author_id) or private.owns_post(c.post_id)
      or private.owns_listing(c.listing_id) or private.is_moderator(),
    a.kind, a.avatar, a.verified
  from public.comments c
  join public.profiles a on a.id = c.author_id
  where (c.post_id = of_post or c.listing_id = of_listing) and not private.is_banned(c.author_id)
  order by c.created_at
  limit 300;
$$;

drop function public.profile_page(text);
create function public.profile_page(of_handle text)
returns table (
  id uuid, handle text, name text, bio text, kind text,
  followers bigint, following bigint, followed boolean,
  posts bigint, avatar text, verified boolean, category text, place text,
  lat double precision, lng double precision, phone text, mine boolean, story uuid,
  created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.bio, a.kind,
    (select count(*) from public.follows f
      where f.followed_id = a.id and not private.is_banned(f.follower_id)),
    (select count(*) from public.follows f
      where f.follower_id = a.id and not private.is_banned(f.followed_id)),
    exists (
      select 1 from public.follows f where f.followed_id = a.id and f.follower_id = auth.uid()
    ),
    (select count(*) from public.posts p where p.author_id = a.id and p.group_id is null),
    a.avatar, a.verified, a.category, a.place, a.lat, a.lng, a.phone, private.acts_as(a.id),
    private.last_story(a.id),
    a.created_at
  from public.profiles a
  where a.handle = lower(of_handle) and not private.is_banned(a.id);
$$;

drop function public.my_follows();
create function public.my_follows()
returns table (
  id uuid, handle text, name text, kind text, avatar text, verified boolean, story uuid
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.kind, a.avatar, a.verified,
    private.last_story(a.id) as story
  from public.profiles a
  where (
      private.acts_as(a.id)
      or a.id in (select f.followed_id from public.follows f where f.follower_id = auth.uid())
    )
    and not private.is_banned(a.id)
  order by (a.id = auth.uid()) desc, (private.last_story(a.id) is not null) desc, a.name
  limit 100;
$$;

drop function public.me();
create function public.me()
returns table (
  id uuid, handle text, name text, bio text, kind text, is_moderator boolean, is_banned boolean,
  avatar text, verified boolean, unread bigint, pending bigint
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.bio, a.kind, private.is_moderator(), private.is_banned(a.id),
    a.avatar, a.verified,
    -- Respuestas de Malla sin leer.
    (select count(*) from private.messages m
      where m.user_id = a.id and m.from_team and not m.read),
    -- Para moderación: mensajes sin leer y reportes abiertos.
    case when private.is_moderator() then
      (select count(*) from private.messages m where not m.from_team and not m.read)
      + (select count(*) from public.reports)
    else 0 end
  from public.profiles a
  where a.id = auth.uid();
$$;

-- ---------- Páginas y verificados ----------

create function public.my_pages()
returns table (id uuid, handle text, name text, kind text, avatar text, verified boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.kind, a.avatar, a.verified
  from public.profiles a
  where a.kind <> 'person' and private.acts_as(a.id)
  order by a.kind = 'team' desc, a.name;
$$;

create function public.create_page(handle text, name text, bio text, category text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_write() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if handle ~ '(malla|admin|soporte|oficial|moderador)' then
    raise exception 'usuario_reservado' using errcode = 'P0001';
  end if;
  if (select count(*) from public.profiles p where p.owner_id = auth.uid()) >= 5 then
    raise exception 'limite_paginas' using errcode = 'P0001';
  end if;
  insert into public.profiles (id, kind, owner_id, handle, name, bio, category)
  values (gen_random_uuid(), 'page', auth.uid(),
    create_page.handle, create_page.name, create_page.bio, create_page.category);
end;
$$;

/* Regresa las fotos que ya nadie usa, para que la app las borre del almacén. */
create function public.delete_page(page uuid) returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  images text[];
begin
  if not exists (select 1 from public.profiles where id = page and owner_id = auth.uid()) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  select array_agg(x) into images from (
    select image from public.posts where author_id = page and image is not null
    union all select image from public.stories where author_id = page
    union all select unnest(l.images) from public.listings l where l.seller_id = page
    union all select avatar from public.profiles where id = page and avatar is not null
  ) all_images(x);
  delete from public.profiles where id = page;
  return query select unnest(images);
end;
$$;

create function public.set_verified(who uuid, on_off boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.profiles set verified = on_off where id = who and kind <> 'team';
end;
$$;

/* El verificado respalda un nombre: si cambia, se revisa otra vez. */
create function private.drop_badge() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.verified and new.kind <> 'team'
    and (new.name is distinct from old.name or new.handle is distinct from old.handle) then
    new.verified := false;
  end if;
  return new;
end;
$$;
create trigger drop_badge before update of name, handle on public.profiles
  for each row execute function private.drop_badge();

-- ---------- Grupos ----------

create function public.local_groups(search text default null, only_group uuid default null)
returns table (
  id uuid, name text, about text, place text, members bigint, joined boolean, mine boolean,
  can_delete boolean
)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.about, g.place, count(m.user_id) as members,
    private.is_member(g.id) as joined, private.runs_group(g.id),
    private.runs_group(g.id) or private.is_moderator()
  from public.groups g
  left join public.group_members m on m.group_id = g.id and not private.is_banned(m.user_id)
  where (g.owner_id is null or not private.is_banned(g.owner_id))
    and (only_group is null or g.id = only_group)
    and (search is null or position(
      private.plain(search) in private.plain(g.name || ' ' || coalesce(g.place, ''))) > 0)
  group by g.id
  order by joined desc, members desc, g.created_at
  limit 100;
$$;

create function public.create_group(name text, about text, place text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  new_id uuid;
begin
  if not private.can_write() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if (select count(*) from public.groups g where g.owner_id = auth.uid()) >= 5 then
    raise exception 'limite_grupos' using errcode = 'P0001';
  end if;
  insert into public.groups (owner_id, name, about, place)
    values (auth.uid(), create_group.name, create_group.about, create_group.place)
    returning id into new_id;
  insert into public.group_members (group_id, user_id) values (new_id, auth.uid());
  return new_id;
end;
$$;

-- ---------- Historias ----------

create function public.live_stories(of_handle text)
returns table (
  id uuid, author_id uuid, image text, text text, created_at timestamptz, can_delete boolean
)
language sql stable security definer set search_path = '' as $$
  select s.id, s.author_id, s.image, s.text, s.created_at,
    private.acts_as(s.author_id) or private.is_moderator()
  from public.stories s
  join public.profiles a on a.id = s.author_id
  where a.handle = lower(of_handle) and s.created_at > now() - interval '1 day'
    and not private.is_banned(s.author_id)
  order by s.created_at;
$$;

/* Quita mis historias vencidas y regresa sus fotos para borrarlas del almacén. */
create function public.clean_stories() returns setof text
language sql security definer set search_path = '' as $$
  delete from public.stories
  where created_by = auth.uid() and created_at <= now() - interval '1 day'
  returning image;
$$;

-- ---------- Marketplace ----------

create function public.market(
  search text default null,
  in_category text default null,
  min_price int default null,
  max_price int default null,
  sort text default 'recent',
  by_seller uuid default null,
  only_listing uuid default null,
  only_saved boolean default false,
  skip int default 0,
  max_rows int default 20
) returns table (
  id uuid, title text, price int, category text, condition text, description text,
  images text[], place text, sold boolean, created_at timestamptz,
  has_phone boolean, phone text, saved boolean, mine boolean, can_delete boolean,
  seller_id uuid, handle text, name text, kind text, avatar text, verified boolean,
  seller_since timestamptz
)
language sql stable security definer set search_path = '' as $$
  select l.id, l.title, l.price, l.category, l.condition, l.description,
    l.images, l.place, l.sold, l.created_at,
    l.phone is not null,
    -- El teléfono solo se entrega con sesión y de uno en uno: no se puede copiar la lista.
    case when only_listing is not null and private.can_write() then l.phone end,
    exists (select 1 from public.saves s where s.listing_id = l.id and s.user_id = auth.uid()),
    private.acts_as(l.seller_id),
    private.acts_as(l.seller_id) or private.is_moderator(),
    a.id, a.handle, a.name, a.kind, a.avatar, a.verified, a.created_at
  from public.listings l
  join public.profiles a on a.id = l.seller_id
  where not private.is_banned(l.seller_id)
    and (only_listing is null or l.id = only_listing)
    and (by_seller is null or l.seller_id = by_seller)
    and (not l.sold or only_listing is not null or by_seller is not null or only_saved)
    and (in_category is null or l.category = in_category)
    and (min_price is null or l.price >= min_price)
    and (max_price is null or l.price <= max_price)
    and (not only_saved or exists (
      select 1 from public.saves s where s.listing_id = l.id and s.user_id = auth.uid()))
    and (search is null or not exists (
      select 1 from unnest(string_to_array(private.plain(search), ' ')) word
      where word <> '' and position(
        word in private.plain(l.title || ' ' || l.description || ' ' || l.place)) = 0))
  order by
    case when sort = 'cheap' then l.price end,
    case when sort = 'expensive' then l.price end desc,
    l.created_at desc, l.id
  limit least(greatest(max_rows, 1), 40) offset greatest(skip, 0);
$$;

-- ---------- Buzón ----------

create function public.send_message(message text, to_user uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_write() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if to_user is not null then
    if not private.is_moderator() then raise exception 'sin_permiso' using errcode = '42501'; end if;
    insert into private.messages (user_id, from_team, text) values (to_user, true, message);
    return;
  end if;
  if (select count(*) from private.messages
      where user_id = auth.uid() and not from_team and created_at > now() - interval '1 day') >= 30 then
    raise exception 'limite_mensajes' using errcode = 'P0001';
  end if;
  insert into private.messages (user_id, from_team, text) values (auth.uid(), false, message);
end;
$$;

/* Mi conversación con Malla o, si modero, la de otra persona. Al abrirla queda leída. */
create function public.read_messages(of_user uuid default null)
returns table (id uuid, from_team boolean, text text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  thread uuid := coalesce(of_user, auth.uid());
begin
  if auth.uid() is null or (of_user is not null and not private.is_moderator()) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  update private.messages m set read = true
    where m.user_id = thread and not m.read and m.from_team = (of_user is null);
  return query
    select * from (
      select m.id, m.from_team, m.text, m.created_at from private.messages m
      where m.user_id = thread order by m.created_at desc limit 200
    ) last order by last.created_at;
end;
$$;

create function public.inbox()
returns table (
  user_id uuid, handle text, name text, avatar text, verified boolean, kind text,
  last_text text, last_from_team boolean, last_at timestamptz, unread bigint,
  city text, state text
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.avatar, a.verified, a.kind,
    m.text, m.from_team, m.created_at,
    (select count(*) from private.messages u
      where u.user_id = a.id and not u.from_team and not u.read),
    p.city, p.state
  from public.profiles a
  join lateral (
    select x.text, x.from_team, x.created_at from private.messages x
    where x.user_id = a.id order by x.created_at desc limit 1
  ) m on true
  left join private.pioneers p on p.user_id = a.id
  where private.is_moderator()
  order by m.created_at desc
  limit 200;
$$;

-- ---------- Pioneros ----------

create function private.city_position(who uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from private.pioneers p, private.pioneers mine
  where mine.user_id = who
    and private.plain(p.city) = private.plain(mine.city)
    and private.plain(p.state) = private.plain(mine.state)
    and (p.created_at, p.user_id) <= (mine.created_at, mine.user_id);
$$;

/* turn = 1 es la primera persona de esa ciudad: la pionera. */
create function public.my_city()
returns table (city text, state text, turn bigint)
language sql stable security definer set search_path = '' as $$
  select p.city, p.state, private.city_position(p.user_id)
  from private.pioneers p where p.user_id = auth.uid();
$$;

create function public.claim_city(city text, state text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_write() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  insert into private.pioneers (user_id, city, state)
    values (auth.uid(), btrim(claim_city.city), btrim(claim_city.state))
  on conflict (user_id) do update
    set city = excluded.city, state = excluded.state, created_at = now();
  perform public.send_message(
    'Quiero abrir Malla en ' || btrim(claim_city.city) || ', ' || btrim(claim_city.state) || '.');
end;
$$;

-- ---------- Moderación ----------

drop function public.open_reports();
create function public.open_reports()
returns table (
  target uuid, target_type text, post_id uuid, image text, author_id uuid, handle text,
  text text, reasons text[], total bigint, listing_id uuid, group_id uuid, images text[]
)
language sql stable security definer set search_path = '' as $$
  select coalesce(r.comment_id, r.post_id, r.listing_id, r.story_id, r.profile_id, r.group_id),
    case when r.comment_id is not null then 'comment' when r.post_id is not null then 'post'
      when r.listing_id is not null then 'listing' when r.story_id is not null then 'story'
      when r.profile_id is not null then 'profile' else 'group' end,
    p.id, coalesce(p.image, s.image), a.id, a.handle,
    coalesce(c.text, l.title, s.text, g.name, p.caption, a.bio),
    array_agg(r.reason order by r.created_at), count(*),
    l.id, g.id,
    case when l.id is not null then l.images
      when s.id is not null then array[s.image] when p.image is not null then array[p.image]
      else '{}' end
  from public.reports r
  left join public.comments c on c.id = r.comment_id
  left join public.posts p on p.id = coalesce(r.post_id, c.post_id)
  left join public.listings l on l.id = coalesce(r.listing_id, c.listing_id)
  left join public.stories s on s.id = r.story_id
  left join public.groups g on g.id = r.group_id
  left join public.profiles a
    on a.id = coalesce(c.author_id, p.author_id, l.seller_id, s.author_id, g.owner_id, r.profile_id)
  where private.is_moderator() and (a.id is null or not private.is_banned(a.id))
  group by r.comment_id, r.post_id, r.listing_id, r.story_id, r.profile_id, r.group_id,
    p.id, l.id, s.id, g.id, a.id, c.text
  order by count(*) desc, min(r.created_at)
  limit 100;
$$;

create or replace function public.ban_account(who uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_moderator() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  if exists (select 1 from private.moderators m where m.user_id = who)
    or exists (
      select 1 from public.profiles p
      where p.id = who and (p.kind = 'team' or p.owner_id in (select user_id from private.moderators))
    ) then
    raise exception 'es_moderador' using errcode = '42501';
  end if;
  insert into private.bans (user_id) values (who) on conflict do nothing;
end;
$$;

-- ---------- Permisos ----------
-- Se cierra todo y se vuelve a dar solo lo necesario. owner_id y created_by no se entregan nunca.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public;

grant select (id, handle, name, bio, kind, created_at, verified, avatar, category)
  on public.profiles to anon, authenticated;
grant select (id, author_id, image, width, height, alt, caption, place, created_at, group_id)
  on public.posts to anon, authenticated;
grant select (id, post_id, listing_id, author_id, text, created_at)
  on public.comments to anon, authenticated;
grant select on public.likes, public.follows, public.reports, public.group_members, public.saves
  to authenticated;
grant select (id) on public.groups, public.stories, public.listings to authenticated;

grant insert (handle, name, bio, avatar),
  update (handle, name, bio, avatar, category, place, lat, lng, phone)
  on public.profiles to authenticated;
grant insert (author_id, group_id, image, width, height, alt, caption, place, lat, lng), delete
  on public.posts to authenticated;
grant insert (post_id), delete on public.likes to authenticated;
grant insert (post_id, listing_id, author_id, text), delete on public.comments to authenticated;
grant insert (followed_id), delete on public.follows to authenticated;
grant insert (post_id, comment_id, listing_id, story_id, profile_id, group_id, reason), delete
  on public.reports to authenticated;
grant update (name, about, place), delete on public.groups to authenticated;
grant insert (group_id), delete on public.group_members to authenticated;
grant insert (author_id, image, text), delete on public.stories to authenticated;
grant insert (seller_id, title, price, category, condition, description, images, place, phone),
  update (title, price, category, condition, description, place, phone, sold), delete
  on public.listings to authenticated;
grant insert (listing_id), delete on public.saves to authenticated;

grant execute on function private.is_banned(uuid) to anon, authenticated;
grant execute on function private.is_moderator(), private.can_write(), private.can_upload(),
  private.owns_post(uuid), private.owns_listing(uuid), private.acts_as(uuid),
  private.is_member(uuid), private.runs_group(uuid), private.my_photo(text),
  private.my_photos(text[]) to authenticated;
grant execute on function
  public.feed(boolean, uuid, uuid, timestamptz, int, uuid),
  public.post_comments(uuid, uuid), public.profile_page(text),
  public.local_groups(text, uuid), public.live_stories(text),
  public.market(text, text, int, int, text, uuid, uuid, boolean, int, int)
  to anon, authenticated;
grant execute on function public.my_follows(), public.me(), public.open_reports(),
  public.ban_account(uuid), public.delete_my_account(), public.my_pages(),
  public.create_page(text, text, text, text), public.delete_page(uuid),
  public.set_verified(uuid, boolean), public.create_group(text, text, text),
  public.clean_stories(), public.send_message(text, uuid), public.read_messages(uuid),
  public.inbox(), public.my_city(), public.claim_city(text, text) to authenticated;

commit;
