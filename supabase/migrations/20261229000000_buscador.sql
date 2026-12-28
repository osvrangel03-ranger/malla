-- Malla 0.6: buscador que entiende errores y sinónimos, y Explorar con lo más movido.
-- Se corre una sola vez, después de 20261228000000_comunidad.sql. No toca datos: solo agrega
-- funciones y mejora la búsqueda de grupos y Marketplace. La app 0.5 sigue funcionando.

begin;

create extension if not exists fuzzystrmatch with schema extensions;

-- ---------- Comparar palabras ----------

/* Cómo suena un texto: "Voditas" y "bodhitaz" quedan igual. La app hace lo mismo en lib/search.ts. */
create function private.sound(value text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  t text := regexp_replace(private.plain(value), '[^a-z0-9|]+', ' ', 'g');
begin
  t := replace(t, 'x', 'j');
  t := replace(t, 'ch', 'x');
  t := replace(t, 'h', '');
  t := replace(t, 'qu', 'k');
  t := regexp_replace(t, 'c(?=[ei])', 's', 'g');
  t := translate(t, 'czv', 'ksb');
  t := replace(t, 'll', 'y');
  t := regexp_replace(t, 'g(?=[ei])', 'j', 'g');
  t := regexp_replace(t, 'gu(?=[ei])', 'g', 'g');
  return btrim(regexp_replace(t, '([a-z])\1+', '\1', 'g'));
end;
$$;

/* Qué tanto aparece una palabra: 1 completa, 0 nada. `heard` lleva un espacio en cada orilla. */
create function private.word_score(word text, heard text, words text[], fuzzy boolean) returns real
language plpgsql immutable set search_path = '' as $$
declare
  size int := length(word);
  slack int := case when size >= 8 then 2 else 1 end;
  item text;
  steps int;
begin
  if position(' ' || word || ' ' in heard) > 0 then return 1; end if;
  if size >= 2 and position(' ' || word in heard) > 0 then return 0.9; end if;
  if size >= 4 and position(word in heard) > 0 then return 0.6; end if;
  if size >= 6 and position(word in replace(heard, ' ', '')) > 0 then return 0.6; end if;
  if not fuzzy or size < 4 or size > 30 or word ~ '[0-9]' then return 0; end if;
  foreach item in array words loop
    -- También la palabra a medio escribir.
    if size >= 5 and length(item) > size + slack then item := left(item, size); end if;
    if abs(length(item) - size) > slack then continue; end if;
    steps := extensions.levenshtein(item, word);
    if steps <= slack then return 0.5; end if;
    -- Dos letras cambiadas de lugar cuentan como un solo error.
    if steps = 2 and length(item) = size
      and (select string_agg(c, '' order by c) from regexp_split_to_table(item, '') c)
        = (select string_agg(c, '' order by c) from regexp_split_to_table(word, '') c) then
      return 0.5;
    end if;
  end loop;
  return 0;
end;
$$;

/* Qué tan bien responde `doc` a lo buscado, de 0 a 1. Cada palabra puede traer sinónimos
   separados con "|": "taco|taqueria centro". De tres palabras en adelante puede faltar una. */
create function private.score(search text, doc text) returns real
language plpgsql immutable set search_path = '' as $$
declare
  heard text := private.sound(left(doc, 1500));
  words text[] := string_to_array(heard, ' ');
  asked text[] := (string_to_array(private.sound(left(search, 400)), ' '))[1:8];
  options text[];
  word text;
  best real;
  total real := 0;
  missing int := 0;
begin
  if coalesce(cardinality(asked), 0) = 0 or heard = '' then return 0; end if;
  heard := ' ' || heard || ' ';
  foreach word in array asked loop
    options := string_to_array(word, '|');
    best := 0;
    for i in 1..least(cardinality(options), 12) loop
      if options[i] = '' then continue; end if;
      best := greatest(best,
        private.word_score(options[i], heard, words, i = 1) * case when i = 1 then 1 else 0.8 end);
      exit when best = 1;
    end loop;
    if best = 0 then missing := missing + 1; end if;
    total := total + best;
  end loop;
  if missing > (cardinality(asked) >= 3)::int then return 0; end if;
  return total / cardinality(asked);
end;
$$;

-- ---------- Buscar ----------

create function public.search_people(search text, max_rows int default 12)
returns table (
  id uuid, handle text, name text, kind text, avatar text, verified boolean,
  category text, place text, followers bigint
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.handle, a.name, a.kind, a.avatar, a.verified, a.category, a.place, f.total
  from public.profiles a
  cross join lateral (
    select greatest(
      private.score(search, concat_ws(' ', a.name, a.handle, a.category, a.place)),
      private.score(search, a.bio) * 0.6) as value
  ) s
  cross join lateral (
    select count(*) as total from public.follows x
    where x.followed_id = a.id and not private.is_banned(x.follower_id)
  ) f
  where s.value > 0 and not private.is_banned(a.id)
  order by s.value desc, a.verified desc, f.total desc, a.name
  limit least(greatest(max_rows, 1), 30);
$$;

/* Regresa lo mismo que feed, de las 1000 más recientes. Lo de un grupo solo le sale a sus miembros. */
create function public.search_posts(search text, max_rows int default 12)
returns table (
  id uuid, author_id uuid, handle text, name text, kind text,
  image text, width int, height int, alt text, caption text, place text,
  link_label text, link_href text, created_at timestamptz,
  likes bigint, comments bigint, liked boolean,
  avatar text, verified boolean, lat double precision, lng double precision,
  group_id uuid, group_name text, mine boolean, can_delete boolean
)
language sql stable security definer set search_path = '' as $$
  with recent as (
    select p.id, p.created_at, concat_ws(' ', p.caption, p.place, a.name, a.handle) as doc
    from public.posts p join public.profiles a on a.id = p.author_id
    where p.group_id is null or private.is_member(p.group_id)
    order by p.created_at desc limit 1000
  ), best as (
    select r.id, r.created_at, private.score(search, r.doc) as value from recent r
  )
  select f.* from (
    select * from best where value > 0
    order by value desc, created_at desc limit least(greatest(max_rows, 1), 30)
  ) b cross join lateral public.feed(only_post => b.id) f
  order by b.value desc, b.created_at desc;
$$;

-- ---------- Explorar ----------

/* Lo de la zona que no sigues, primero lo más movido: suman los me gusta y las personas que
   comentan (valen doble), sin contar al autor, y con los días va perdiendo fuerza. */
create function public.explore(skip int default 0, max_rows int default 12)
returns table (
  id uuid, author_id uuid, handle text, name text, kind text,
  image text, width int, height int, alt text, caption text, place text,
  link_label text, link_href text, created_at timestamptz,
  likes bigint, comments bigint, liked boolean,
  avatar text, verified boolean, lat double precision, lng double precision,
  group_id uuid, group_name text, mine boolean, can_delete boolean
)
language sql stable security definer set search_path = '' as $$
  with recent as (
    select p.id, p.author_id, p.created_by, p.created_at from public.posts p
    where p.group_id is null
      and not private.is_banned(p.author_id)
      and not private.acts_as(p.author_id)
      and not exists (
        select 1 from public.follows f
        where f.follower_id = auth.uid() and f.followed_id = p.author_id)
    order by p.created_at desc limit 1000
  ), ranked as (
    select r.id, r.created_at, (
      1
      + (select count(*) from public.likes l
          where l.post_id = r.id and l.user_id is distinct from r.created_by
            and not private.is_banned(l.user_id))
      + 2 * (select count(distinct c.created_by) from public.comments c
          where c.post_id = r.id and c.created_by is distinct from r.created_by
            and not private.is_banned(c.author_id))
    ) / power(extract(epoch from now() - r.created_at) / 3600 + 12, 1.3) as heat
    from recent r
  )
  select f.* from (
    select * from ranked order by heat desc, id
    limit least(greatest(max_rows, 1), 30) offset greatest(skip, 0)
  ) b cross join lateral public.feed(only_post => b.id) f
  order by b.heat desc, b.id;
$$;

-- ---------- Grupos y Marketplace, con el mismo buscador ----------

create or replace function public.local_groups(search text default null, only_group uuid default null)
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
    and (search is null or private.score(search, concat_ws(' ', g.name, g.place, g.about)) > 0)
  group by g.id
  order by
    case when search is not null then private.score(search, concat_ws(' ', g.name, g.place)) end desc,
    joined desc, members desc, g.created_at
  limit 100;
$$;

create or replace function public.market(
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
  -- El título manda sobre la descripción.
  cross join lateral (
    select case when search is not null then greatest(
      private.score(search, concat_ws(' ', l.title, l.category, l.place)),
      private.score(search, concat_ws(' ', l.title, l.category, l.description, l.place)) * 0.7
    ) end as value
  ) found
  where not private.is_banned(l.seller_id)
    and (only_listing is null or l.id = only_listing)
    and (by_seller is null or l.seller_id = by_seller)
    and (not l.sold or only_listing is not null or by_seller is not null or only_saved)
    and (in_category is null or l.category = in_category)
    and (min_price is null or l.price >= min_price)
    and (max_price is null or l.price <= max_price)
    and (not only_saved or exists (
      select 1 from public.saves s where s.listing_id = l.id and s.user_id = auth.uid()))
    and (search is null or found.value > 0)
  order by
    case when sort = 'cheap' then l.price end,
    case when sort = 'expensive' then l.price end desc,
    case when sort = 'recent' then found.value end desc nulls last,
    l.created_at desc, l.id
  limit least(greatest(max_rows, 1), 40) offset greatest(skip, 0);
$$;

-- ---------- Permisos ----------

revoke all on function private.sound(text), private.word_score(text, text, text[], boolean),
  private.score(text, text) from public;
revoke all on function public.search_people(text, int), public.search_posts(text, int),
  public.explore(int, int) from public;
grant execute on function public.search_people(text, int), public.search_posts(text, int),
  public.explore(int, int) to anon, authenticated;

commit;
