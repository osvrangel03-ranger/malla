-- Malla 0.6.1: nombres que no engañan, suspensiones que no se esquivan y aros de historias.
-- Se corre una sola vez, después de 20261229000000_buscador.sql. No borra datos.

begin;

-- ---------- Nombres que no se hacen pasar por Malla ni por verificados ----------

create function private.check_name() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  compact text;
begin
  if to_jsonb(new) ->> 'kind' = 'team' then return new; end if;
  -- Fuera palomitas de adorno, caracteres invisibles y los que voltean el texto.
  new.name := btrim(regexp_replace(new.name,
    '[\u2705\u2713\u2714\u2611\U0001F5F8\U0001F5F9\u0001-\u001F\u007F\u00AD\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]',
    '', 'g'));
  -- Letras griegas y cirílicas que se ven iguales a las nuestras.
  if new.name ~ '[\u0370-\u052F]' then
    raise exception 'usuario_reservado' using errcode = 'P0001';
  end if;
  compact := regexp_replace(private.plain(normalize(new.name, NFKC)), '[^a-z0-9]', '', 'g');
  if compact ~ '^(equipo|soporte|admin|administrador|administracion|moderador|moderacion|cuenta|oficial|app|la|red)*(de)?malla(app|oficial|soporte|beta|tampico|madero|altamira|admin|moderador|mx|red|social|ayuda)*$'
    or compact ~ '^(admin|administrador|administracion|moderador|moderacion|soporte|verificado|verificada)$' then
    raise exception 'usuario_reservado' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger check_name before insert or update of name on public.profiles
  for each row execute function private.check_name();
create trigger check_name before insert or update of name on public.groups
  for each row execute function private.check_name();

-- ---------- Suspendidos: borrar la cuenta y volver a entrar no los limpia ----------
-- Se guarda una huella del correo, no el correo, y solo si la cuenta estaba suspendida.

create table private.banned_emails (hash text primary key, created_at timestamptz not null default now());
alter table private.banned_emails enable row level security;

create function private.email_hash(who uuid) returns text
language sql stable security definer set search_path = '' as $$
  select encode(sha256(convert_to(lower(u.email), 'UTF8')), 'hex')
  from auth.users u where u.id = who and u.email is not null;
$$;

create function private.keep_ban() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.bans where user_id = old.id) and old.email is not null then
    insert into private.banned_emails (hash)
      values (encode(sha256(convert_to(lower(old.email), 'UTF8')), 'hex'))
      on conflict do nothing;
  end if;
  return old;
end;
$$;
create trigger keep_ban before delete on auth.users
  for each row execute function private.keep_ban();

create function private.check_ban() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'person' and exists (
    select 1 from private.banned_emails where hash = private.email_hash(new.id)
  ) then
    raise exception 'cuenta_suspendida' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger check_ban before insert on public.profiles
  for each row execute function private.check_ban();

-- ---------- Aros: quién tiene una historia viva ----------

create function public.stories_now() returns table (author_id uuid, story uuid)
language sql stable security definer set search_path = '' as $$
  select x.author_id, x.id from (
    select distinct on (s.author_id) s.author_id, s.id, s.created_at
    from public.stories s
    where s.created_at > now() - interval '1 day' and not private.is_banned(s.author_id)
    order by s.author_id, s.created_at desc
  ) x
  order by x.created_at desc
  limit 500;
$$;

revoke all on function private.check_name(), private.email_hash(uuid), private.keep_ban(),
  private.check_ban() from public;
revoke all on function public.stories_now() from public;
grant execute on function public.stories_now() to anon, authenticated;

commit;
