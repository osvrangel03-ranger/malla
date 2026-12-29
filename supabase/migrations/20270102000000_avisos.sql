-- Malla 0.7: avisos de seguidores, comentarios y me gusta, y WhatsApp obligatorio al vender.
-- Se corre una sola vez, después de 20270101000000_fotos.sql. No borra datos.
-- Los avisos se calculan de lo que ya existe: si alguien quita su me gusta, el aviso desaparece.

begin;

-- Solo se avisa de lo que pase desde hoy.
alter table private.settings add column notices_since timestamptz not null default now();

create table private.notice_state (
  user_id uuid primary key references public.profiles on delete cascade,
  seen_at timestamptz not null default now()
);

-- Teléfonos con avisos. La clave se guarda como huella y solo sirve para leer avisos.
create table private.devices (
  hash text primary key,
  user_id uuid not null references public.profiles on delete cascade,
  pushed_at timestamptz not null default now(),
  next_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index devices_by_user on private.devices (user_id, created_at);
alter table private.notice_state enable row level security;
alter table private.devices enable row level security;

/* Lo que le pasó a una persona, a sus páginas y, si modera, a la cuenta de Malla. */
create function private.events(who uuid, since timestamptz)
returns table (
  kind text, account_id uuid, post_id uuid, listing_id uuid, actor_id uuid, text text,
  created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select a.id from public.profiles a
    where a.id = who or a.owner_id = who
      or (a.kind = 'team' and exists (select 1 from private.moderators m where m.user_id = who))
  ), start as (
    select greatest(since, s.notices_since) as at from private.settings s
  )
  select e.* from (
    select 'follow', f.followed_id, null::uuid, null::uuid, f.follower_id, '', f.created_at
    from public.follows f, start
    where f.followed_id in (select id from mine) and f.follower_id <> who and f.created_at > start.at
    union all
    select 'like', p.author_id, p.id, null, l.user_id, '', l.created_at
    from public.posts p join public.likes l on l.post_id = p.id, start
    where p.author_id in (select id from mine) and l.user_id <> who and l.created_at > start.at
    union all
    select 'comment', p.author_id, p.id, null, c.author_id, c.text, c.created_at
    from public.posts p join public.comments c on c.post_id = p.id, start
    where p.author_id in (select id from mine) and c.created_by is distinct from who
      and c.created_at > start.at
    union all
    select 'comment', i.seller_id, null, i.id, c.author_id, c.text, c.created_at
    from public.listings i join public.comments c on c.listing_id = i.id, start
    where i.seller_id in (select id from mine) and c.created_by is distinct from who
      and c.created_at > start.at
  ) e (kind, account_id, post_id, listing_id, actor_id, text, created_at)
  where not private.is_banned(e.actor_id);
$$;

create function private.seen_at(who uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.seen_at from private.notice_state s where s.user_id = who), '-infinity');
$$;

/* Seguidores uno por uno; comentarios y me gusta, juntos por publicación.
   Los me gusta dicen cuántos, nunca quién. */
create function public.my_notices()
returns table (
  kind text, account_name text, is_page boolean, post_id uuid, listing_id uuid, total bigint,
  handle text, name text, avatar text, verified boolean, actor_kind text,
  text text, image text, last_at timestamptz, unread boolean
)
language sql stable security definer set search_path = '' as $$
  with grouped as (
    select e.kind, e.account_id, e.post_id, e.listing_id, count(*) as total,
      (array_agg(e.actor_id order by e.created_at desc))[1] as actor_id,
      (array_agg(e.text order by e.created_at desc))[1] as text,
      max(e.created_at) as last_at,
      e.created_at > private.seen_at(auth.uid()) as unread
    from private.events(auth.uid(), now() - interval '30 days') e
    group by e.kind, e.account_id, e.post_id, e.listing_id, unread,
      case when e.kind = 'follow' then e.actor_id end
    order by last_at desc limit 60
  )
  select g.kind, a.name, a.kind <> 'person', g.post_id, g.listing_id, g.total,
    w.handle, w.name, w.avatar, w.verified, w.kind, g.text,
    coalesce(p.image, i.images[1]), g.last_at, g.unread
  from grouped g
  join public.profiles a on a.id = g.account_id
  left join public.profiles w on w.id = g.actor_id and g.kind <> 'like'
  left join public.posts p on p.id = g.post_id
  left join public.listings i on i.id = g.listing_id
  order by g.last_at desc;
$$;

create function public.see_notices() returns void
language sql security definer set search_path = '' as $$
  insert into private.notice_state (user_id)
    select id from public.profiles where id = auth.uid()
    on conflict (user_id) do update set seen_at = now();
$$;

-- ---------- Avisos en el teléfono ----------

/* Regresa la clave de este teléfono. Hasta 5 por persona: el más viejo se olvida. */
create function public.register_device() returns text
language plpgsql security definer set search_path = '' as $$
declare
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  insert into private.devices (hash, user_id)
    values (encode(sha256(convert_to(token, 'UTF8')), 'hex'), auth.uid());
  delete from private.devices d where d.hash in (
    select x.hash from private.devices x where x.user_id = auth.uid()
    order by x.created_at desc, x.hash offset 5
  );
  return token;
end;
$$;

create function public.forget_device(device text) returns void
language sql security definer set search_path = '' as $$
  delete from private.devices where hash = encode(sha256(convert_to(device, 'UTF8')), 'hex');
$$;

create function private.how_many(total bigint, one text, many text) returns text
language sql immutable set search_path = '' as $$
  select case when total = 1 then '1 ' || one else total || ' ' || many end;
$$;

/* Lo nuevo para este teléfono, ya redactado. Hasta 5 cosas se avisan por separado; si son más,
   sale un solo resumen y el siguiente aviso espera al menos dos horas. */
create function public.device_notices(device text)
returns table (title text, body text, route text, tag text)
language plpgsql security definer set search_path = '' as $$
declare
  phone private.devices;
  since timestamptz;
  likes bigint;
  comments bigint;
  follows bigint;
begin
  select * into phone from private.devices d
    where d.hash = encode(sha256(convert_to(device, 'UTF8')), 'hex') for update;
  if phone.hash is null or phone.next_at > now() or private.is_banned(phone.user_id) then return; end if;
  since := greatest(phone.pushed_at, private.seen_at(phone.user_id));
  select count(*) filter (where e.kind = 'like'), count(*) filter (where e.kind = 'comment'),
      count(*) filter (where e.kind = 'follow')
    into likes, comments, follows from private.events(phone.user_id, since) e;
  if likes + comments + follows = 0 then return; end if;
  update private.devices d set pushed_at = now(),
    next_at = case when likes + comments + follows > 5 then now() + interval '2 hours' else now() end
    where d.hash = phone.hash;

  if likes + comments + follows > 5 then
    return query select
      'Tienes ' || (likes + comments + follows) || ' reacciones nuevas',
      array_to_string(array_remove(array[
        case when likes > 0 then likes || ' me gusta' end,
        case when comments > 0 then private.how_many(comments, 'comentario', 'comentarios') end,
        case when follows > 0 then private.how_many(follows, 'seguidor', 'seguidores') end
      ], null), ', '),
      '#/avisos', 'resumen';
    return;
  end if;

  return query
    select
      case e.kind when 'follow' then w.name || ' te sigue'
        when 'comment' then w.name || ' comentó'
        else 'Me gusta' end
        || case when a.kind = 'person' then '' else ' · ' || a.name end,
      case e.kind when 'follow' then '@' || w.handle
        when 'comment' then left(e.text, 160)
        else case when count(*) = 1 then 'A alguien le gustó tu publicación'
          else 'A ' || count(*) || ' personas les gustó tu publicación' end end,
      case when e.kind = 'follow' then '#/perfil/' || w.handle
        when e.listing_id is not null then '#/articulo/' || e.listing_id
        else '#/publicacion/' || e.post_id end,
      e.kind || ':' || coalesce(e.event, e.post_id::text)
    from (
      select x.*, case when x.kind <> 'like' then x.actor_id end as who,
        case when x.kind <> 'like' then x.actor_id || ':' || extract(epoch from x.created_at) end as event
      from private.events(phone.user_id, since) x
    ) e
    join public.profiles a on a.id = e.account_id
    left join public.profiles w on w.id = e.who
    group by e.kind, a.kind, a.name, w.name, w.handle, e.text, e.listing_id, e.post_id, e.event
    order by max(e.created_at);
end;
$$;

-- ---------- Cuántos avisos hay sin ver ----------

drop function public.me();
create function public.me()
returns table (
  id uuid, handle text, name text, bio text, kind text, is_moderator boolean, is_banned boolean,
  avatar text, verified boolean, unread bigint, pending bigint, notices bigint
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
    else 0 end,
    (select count(*) from private.events(a.id,
      greatest(private.seen_at(a.id), now() - interval '30 days')))
  from public.profiles a
  where a.id = auth.uid();
$$;

-- ---------- Vender pide WhatsApp ----------
-- Los artículos de antes siguen como estaban y todavía se pueden marcar como vendidos.

create function private.need_phone() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and new.phone is null then
    raise exception 'falta_whatsapp' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger need_phone before insert or update of phone on public.listings
  for each row execute function private.need_phone();

revoke all on function private.events(uuid, timestamptz), private.seen_at(uuid),
  private.how_many(bigint, text, text), private.need_phone() from public;
revoke all on function public.me(), public.my_notices(), public.see_notices(),
  public.register_device(), public.forget_device(text), public.device_notices(text)
  from public, anon, authenticated;
grant execute on function public.me(), public.my_notices(), public.see_notices(),
  public.register_device() to authenticated;
grant execute on function public.forget_device(text), public.device_notices(text)
  to anon, authenticated;

commit;
