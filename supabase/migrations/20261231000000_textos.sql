-- Malla 0.6.2: el @ se elige una vez, el verificado se conserva y hay freno al spam de texto.
-- Se corre una sola vez, después de 20261230000000_seguridad.sql. No borra datos.

begin;

-- ---------- El @ no cambia ----------

create function private.lock_handle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.handle is distinct from old.handle then
    raise exception 'usuario_fijo' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger lock_handle before update of handle on public.profiles
  for each row execute function private.lock_handle();

-- ---------- El verificado se conserva al cambiar de nombre ----------
-- Moderación recibe un aviso, por si el nombre nuevo busca engañar.

drop trigger drop_badge on public.profiles;
drop function private.drop_badge();

create function private.note_rename() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  team uuid;
begin
  select id into team from public.profiles where kind = 'team' limit 1;
  delete from public.reports where reporter_id = team and profile_id = new.id;
  insert into public.reports (reporter_id, profile_id, reason) values (
    team, new.id, 'Cuenta verificada: cambió su nombre de "' || old.name || '" a "' || new.name || '"');
  return null;
end;
$$;
create trigger note_rename after update of name on public.profiles
  for each row
  when (old.verified and new.kind <> 'team' and new.name is distinct from old.name)
  execute function private.note_rename();

-- ---------- Textos: limpieza y freno al spam ----------

/* Sin renglones vacíos de más, letras repetidas sin fin ni marcas encimadas. */
create function private.tidy(value text) returns text
language sql immutable set search_path = '' as $$
  select btrim(
    regexp_replace(regexp_replace(regexp_replace(value,
      '([\u0300-\u036F\u0483-\u0489\u20D0-\u20F0])[\u0300-\u036F\u0483-\u0489\u20D0-\u20F0]{2,}', '\1', 'g'),
      '(\s*\n){3,}', E'\n\n', 'g'),
      '(.)\1{11,}', '\1\1\1\1\1\1\1\1\1\1\1\1', 'g'),
    E' \t\r\n');
$$;

create function private.too_many_links(value text) returns boolean
language sql immutable set search_path = '' as $$
  select count(*) > 2 from regexp_matches(value, '(https?://|www\.)', 'gi');
$$;

create function private.tidy_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if tg_table_name = 'profiles' then
    new.bio := private.tidy(new.bio);
    new.name := private.tidy(regexp_replace(new.name, '\s+', ' ', 'g'));
  elsif tg_table_name = 'groups' then
    new.about := private.tidy(new.about);
    new.name := private.tidy(regexp_replace(new.name, '\s+', ' ', 'g'));
  elsif tg_table_name = 'stories' then
    new.text := private.tidy(new.text);
  elsif tg_table_name = 'listings' then
    new.title := private.tidy(regexp_replace(new.title, '\s+', ' ', 'g'));
    new.description := private.tidy(new.description);
    if private.too_many_links(new.description) then
      raise exception 'muchos_enlaces' using errcode = 'P0001';
    end if;
  elsif tg_table_name = 'posts' then
    new.caption := private.tidy(new.caption);
    if private.too_many_links(new.caption) then
      raise exception 'muchos_enlaces' using errcode = 'P0001';
    end if;
  else
    new.text := private.tidy(new.text);
    if private.too_many_links(new.text) then
      raise exception 'muchos_enlaces' using errcode = 'P0001';
    end if;
    if me is not null then
      if (select count(*) from public.comments
          where created_by = me and created_at > now() - interval '1 minute') >= 10 then
        raise exception 'limite_comentarios' using errcode = 'P0001';
      end if;
      -- Lo mismo dos veces en un lugar, o un texto largo pegado en muchos.
      if exists (select 1 from public.comments c
          where c.created_by = me and c.text = new.text and c.created_at > now() - interval '1 hour'
            and (c.post_id = new.post_id or c.listing_id = new.listing_id))
        or (char_length(new.text) >= 25 and (select count(*) from public.comments c
          where c.created_by = me and c.text = new.text
            and c.created_at > now() - interval '1 day') >= 2) then
        raise exception 'texto_repetido' using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger a_tidy before insert or update of name, bio on public.profiles
  for each row execute function private.tidy_row();
create trigger a_tidy before insert or update of name, about on public.groups
  for each row execute function private.tidy_row();
create trigger a_tidy before insert on public.stories
  for each row execute function private.tidy_row();
create trigger a_tidy before insert or update of title, description on public.listings
  for each row execute function private.tidy_row();
create trigger a_tidy before insert on public.posts
  for each row execute function private.tidy_row();
create trigger a_tidy before insert on public.comments
  for each row execute function private.tidy_row();

revoke all on function private.lock_handle(), private.note_rename(), private.tidy(text),
  private.too_many_links(text), private.tidy_row() from public;

commit;
