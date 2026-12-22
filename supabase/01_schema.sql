-- =====================================================================
--  LUKAQUU AWARDS — ESQUEMA, SEGURIDAD Y FUNCIONES
--  Ejecutar completo en: Supabase > SQL Editor > New query > Run
--  Se puede volver a ejecutar sin romper nada (es idempotente).
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Esquema privado (NO expuesto por la API pública de Supabase)
-- ---------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

-- Secreto del servidor ("pepper") para convertir los identificadores
-- anónimos de votante en hashes irreversibles. Se genera solo una vez.
create table if not exists private.app_secrets (
  key   text primary key,
  value text not null
);
insert into private.app_secrets (key, value)
values ('vote_pepper', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

-- Rate limiting. Guarda SOLO un hash de la conexión (con sal diaria),
-- nunca la IP en claro, y NO está vinculado a ningún voto.
-- Los registros se borran automáticamente a las 48 h.
create table if not exists private.vote_rate_limits (
  ip_hash      text        not null,
  bucket       text        not null,
  window_start timestamptz not null,
  hits         integer     not null default 0,
  primary key (ip_hash, bucket, window_start)
);
create index if not exists vote_rate_limits_window_idx
  on private.vote_rate_limits (window_start);

-- ---------------------------------------------------------------------
-- Administradores (solo LuKaQuu). Se cargan a mano por SQL.
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- Sin políticas: nadie puede leer ni escribir esta tabla desde la API.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a where a.user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------
-- Configuración general del evento (una sola fila)
-- ---------------------------------------------------------------------
create table if not exists public.event_settings (
  id               boolean primary key default true check (id),
  event_name       text        not null default 'LUKAQUU AWARDS',
  subtitle         text        not null default 'Una noche para reconocer los mejores momentos',
  description      text        not null default 'La comunidad, los momentos y los protagonistas de todo un año reunidos en una sola premiación',
  tagline          text        not null default 'UNA COMUNIDAD. MUCHOS MOMENTOS. UNA SOLA PREMIACIÓN.',
  about_text       text        not null default '',
  organizer_name   text        not null default 'LuKaQuu',
  organizer_bio    text        not null default '',
  organizer_avatar_url text,
  event_date       timestamptz,
  event_year       integer     not null default extract(year from now())::int,
  voting_open      boolean     not null default true,
  socials          jsonb       not null default '{}'::jsonb,
  updated_at       timestamptz not null default now()
);
insert into public.event_settings (id) values (true) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Categorías
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name         text not null check (char_length(name) between 2 and 120),
  description  text not null default '',
  icon         text not null default 'Trophy',
  kind         text not null default 'community' check (kind in ('community', 'clip', 'mention', 'mods')),
  stat_label   text,
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  voting_open  boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists categories_sort_idx on public.categories (sort_order);
-- Tipos de categoría (idempotente, también actualiza bases creadas antes):
--   community = dato de la comunidad (sin votación) · clip = terna de contenido (se vota)
--   mention   = mención especial (se vota)          · mods = agradecimiento a moderadores (sin votación ni ganador)
alter table public.categories drop constraint if exists categories_kind_check;
alter table public.categories add constraint categories_kind_check check (kind in ('community', 'clip', 'mention', 'mods'));

-- ---------------------------------------------------------------------
-- Nominados / participantes (cada fila pertenece a una categoría)
-- ---------------------------------------------------------------------
create table if not exists public.nominees (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid not null references public.categories (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  description   text not null default '',
  avatar_url    text,
  stat_value    text,
  video_type    text check (video_type in ('mp4', 'youtube', 'twitch')),
  video_url     text,
  thumbnail_url text,
  sort_order    integer not null default 0,
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, category_id),
  check ((video_type is null) = (video_url is null))
);
create index if not exists nominees_category_idx on public.nominees (category_id, sort_order);

-- ---------------------------------------------------------------------
-- Votos (PRIVADOS). Nadie puede leerlos salvo el administrador.
-- voter_hash = sha256(token anónimo + pepper secreto). Sin IP, sin datos.
-- La FK compuesta garantiza que el nominado pertenezca a la categoría.
-- ---------------------------------------------------------------------
create table if not exists public.votes (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null,
  nominee_id   uuid not null,
  voter_hash   text not null,
  created_at   timestamptz not null default now(),
  unique (category_id, voter_hash),
  foreign key (nominee_id, category_id)
    references public.nominees (id, category_id) on delete cascade,
  foreign key (category_id) references public.categories (id) on delete cascade
);
create index if not exists votes_nominee_idx on public.votes (nominee_id);

-- ---------------------------------------------------------------------
-- Ganadores oficiales (elegidos a mano por el organizador).
-- Solo son públicos cuando revealed = true.
-- ---------------------------------------------------------------------
create table if not exists public.winners (
  category_id  uuid primary key references public.categories (id) on delete cascade,
  nominee_id   uuid,
  revealed     boolean not null default false,
  revealed_at  timestamptz,
  updated_at   timestamptz not null default now(),
  foreign key (nominee_id, category_id)
    references public.nominees (id, category_id) on delete set null (nominee_id)
);

-- ---------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------
create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_touch_settings on public.event_settings;
create trigger trg_touch_settings before update on public.event_settings
  for each row execute function private.touch_updated_at();
drop trigger if exists trg_touch_categories on public.categories;
create trigger trg_touch_categories before update on public.categories
  for each row execute function private.touch_updated_at();
drop trigger if exists trg_touch_nominees on public.nominees;
create trigger trg_touch_nominees before update on public.nominees
  for each row execute function private.touch_updated_at();
drop trigger if exists trg_touch_winners on public.winners;
create trigger trg_touch_winners before update on public.winners
  for each row execute function private.touch_updated_at();

-- Un ganador no puede quedar "revelado" sin nominado.
create or replace function private.winners_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.nominee_id is null then
    new.revealed := false;
    new.revealed_at := null;
  elsif new.revealed and (tg_op = 'INSERT' or not old.revealed) then
    new.revealed_at := now();
  elsif not new.revealed then
    new.revealed_at := null;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_winners_guard on public.winners;
create trigger trg_winners_guard before insert or update on public.winners
  for each row execute function private.winners_guard();

-- =====================================================================
--  ROW LEVEL SECURITY
-- =====================================================================
alter table public.event_settings enable row level security;
alter table public.categories     enable row level security;
alter table public.nominees       enable row level security;
alter table public.votes          enable row level security;
alter table public.winners        enable row level security;

-- event_settings: lectura pública, edición solo admin
drop policy if exists "settings_public_read" on public.event_settings;
create policy "settings_public_read" on public.event_settings
  for select to anon, authenticated using (true);
drop policy if exists "settings_admin_update" on public.event_settings;
create policy "settings_admin_update" on public.event_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- categories: el público ve solo las activas; admin ve y edita todo
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories
  for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists "categories_admin_write" on public.categories;
create policy "categories_admin_write" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- nominees: el público ve nominados de categorías activas; admin todo
drop policy if exists "nominees_public_read" on public.nominees;
create policy "nominees_public_read" on public.nominees
  for select to anon, authenticated using (
    public.is_admin() or exists (
      select 1 from public.categories c where c.id = category_id and c.is_active
    )
  );
drop policy if exists "nominees_admin_write" on public.nominees;
create policy "nominees_admin_write" on public.nominees
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- votes: SOLO el administrador puede leer/borrar. Nadie inserta directo:
-- los votos entran únicamente por la función cast_vote().
drop policy if exists "votes_admin_read" on public.votes;
create policy "votes_admin_read" on public.votes
  for select to authenticated using (public.is_admin());
drop policy if exists "votes_admin_delete" on public.votes;
create policy "votes_admin_delete" on public.votes
  for delete to authenticated using (public.is_admin());

-- winners: el público solo ve los ganadores ya revelados
drop policy if exists "winners_public_read" on public.winners;
create policy "winners_public_read" on public.winners
  for select to anon, authenticated using (revealed or public.is_admin());
drop policy if exists "winners_admin_write" on public.winners;
create policy "winners_admin_write" on public.winners
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Permisos explícitos de la API (RLS sigue filtrando fila por fila)
grant usage on schema public to anon, authenticated;
grant select on public.event_settings, public.categories, public.nominees, public.winners to anon, authenticated;
grant update on public.event_settings to authenticated;
grant insert, update, delete on public.categories, public.nominees, public.winners to authenticated;
revoke all on public.votes from anon;
revoke insert, update on public.votes from authenticated;
grant select, delete on public.votes to authenticated;
revoke all on public.admins from anon, authenticated;

-- =====================================================================
--  VOTACIÓN ANÓNIMA — función controlada del servidor
--  Devuelve SOLO un estado. Nunca devuelve conteos ni resultados.
--    'ok' | 'already_voted' | 'voting_closed' | 'invalid' | 'rate_limited'
-- =====================================================================
create or replace function public.cast_vote(
  p_category_id uuid,
  p_nominee_id  uuid,
  p_voter_token text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  -- Límites anti-abuso por conexión (ajustables):
  c_max_votes_per_network_per_category_per_day constant integer := 12;
  c_max_attempts_per_network_per_10min         constant integer := 90;

  v_pepper     text;
  v_voter_hash text;
  v_headers    json;
  v_ip         text;
  v_ip_hash    text;
  v_hits       integer;
  v_open       boolean;
  v_kind       text;
begin
  -- 1) Validaciones básicas de entrada
  if p_category_id is null or p_nominee_id is null
     or p_voter_token is null or p_voter_token !~ '^[A-Za-z0-9_-]{32,128}$' then
    return 'invalid';
  end if;

  select value into v_pepper from private.app_secrets where key = 'vote_pepper';

  -- 2) Rate limiting por conexión (hash con sal diaria, nunca la IP en claro)
  begin
    v_headers := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  exception when others then
    v_headers := '{}'::json;
  end;
  v_ip := nullif(trim(coalesce(
            v_headers ->> 'cf-connecting-ip',
            split_part(v_headers ->> 'x-forwarded-for', ',', 1),
            v_headers ->> 'x-real-ip',
            '')), '');

  if v_ip is not null then
    v_ip_hash := encode(extensions.digest(
      v_ip || ':' || v_pepper || ':' || to_char(now() at time zone 'utc', 'YYYY-MM-DD'),
      'sha256'), 'hex');

    -- intentos totales (cualquier categoría) en ventanas de 10 minutos
    insert into private.vote_rate_limits as r (ip_hash, bucket, window_start, hits)
    values (v_ip_hash, 'attempts',
            to_timestamp(floor(extract(epoch from now()) / 600) * 600), 1)
    on conflict (ip_hash, bucket, window_start) do update set hits = r.hits + 1
    returning hits into v_hits;

    if v_hits > c_max_attempts_per_network_per_10min then
      return 'rate_limited';
    end if;

    -- votos aceptados por categoría y por día desde la misma conexión
    select hits into v_hits from private.vote_rate_limits
     where ip_hash = v_ip_hash
       and bucket = 'cat:' || p_category_id::text
       and window_start = date_trunc('day', now());
    if coalesce(v_hits, 0) >= c_max_votes_per_network_per_category_per_day then
      return 'rate_limited';
    end if;
  end if;

  -- 3) Solo se votan las ternas de contenido (clip) y las menciones especiales (mention).
  --    Los datos de la comunidad y el agradecimiento a moderadores no se votan.
  --    ¿La votación está abierta? (global + categoría activa + categoría abierta)
  select (s.voting_open and c.is_active and c.voting_open), c.kind
    into v_open, v_kind
    from public.categories c
    cross join public.event_settings s
   where c.id = p_category_id;

  if v_open is null or v_kind is null or v_kind not in ('clip', 'mention') then
    return 'invalid';
  end if;
  if not v_open then
    return 'voting_closed';
  end if;

  -- 4) El nominado debe pertenecer a la categoría
  if not exists (
    select 1 from public.nominees n
     where n.id = p_nominee_id and n.category_id = p_category_id
  ) then
    return 'invalid';
  end if;

  -- 5) Un voto por categoría y por identificador anónimo
  v_voter_hash := encode(extensions.digest(p_voter_token || ':' || v_pepper, 'sha256'), 'hex');

  insert into public.votes (category_id, nominee_id, voter_hash)
  values (p_category_id, p_nominee_id, v_voter_hash)
  on conflict (category_id, voter_hash) do nothing;

  if not found then
    return 'already_voted';
  end if;

  if v_ip_hash is not null then
    insert into private.vote_rate_limits as r (ip_hash, bucket, window_start, hits)
    values (v_ip_hash, 'cat:' || p_category_id::text, date_trunc('day', now()), 1)
    on conflict (ip_hash, bucket, window_start) do update set hits = r.hits + 1;
  end if;

  -- limpieza ocasional de registros de rate limiting viejos
  if random() < 0.05 then
    delete from private.vote_rate_limits where window_start < now() - interval '48 hours';
  end if;

  return 'ok';
end;
$$;

-- Devuelve en qué categorías ya votó ESTE identificador anónimo
-- (y por quién), para mostrarle su propio estado. No expone a nadie más.
create or replace function public.get_my_votes(p_voter_token text)
returns table (category_id uuid, nominee_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_pepper text;
begin
  if p_voter_token is null or p_voter_token !~ '^[A-Za-z0-9_-]{32,128}$' then
    return;
  end if;
  select value into v_pepper from private.app_secrets where key = 'vote_pepper';
  return query
    select v.category_id, v.nominee_id
      from public.votes v
     where v.voter_hash = encode(extensions.digest(p_voter_token || ':' || v_pepper, 'sha256'), 'hex');
end;
$$;

-- =====================================================================
--  FUNCIONES SOLO PARA ADMINISTRADOR
-- =====================================================================
create or replace function public.admin_vote_results()
returns table (category_id uuid, nominee_id uuid, vote_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
    select n.category_id, n.id, count(v.id)
      from public.nominees n
      left join public.votes v on v.nominee_id = n.id and v.category_id = n.category_id
     group by n.category_id, n.id;
end;
$$;

create or replace function public.admin_reset_votes(p_category_id uuid default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_category_id is null then
    delete from public.votes where true;
    get diagnostics v_deleted = row_count;
    delete from private.vote_rate_limits where true;
  else
    delete from public.votes where category_id = p_category_id;
    get diagnostics v_deleted = row_count;
    delete from private.vote_rate_limits where bucket = 'cat:' || p_category_id::text;
  end if;
  return v_deleted;
end;
$$;

-- Permisos de ejecución
revoke execute on function public.cast_vote(uuid, uuid, text) from public;
grant  execute on function public.cast_vote(uuid, uuid, text) to anon, authenticated;
revoke execute on function public.get_my_votes(text) from public;
grant  execute on function public.get_my_votes(text) to anon, authenticated;
revoke execute on function public.admin_vote_results() from public, anon;
grant  execute on function public.admin_vote_results() to authenticated;
revoke execute on function public.admin_reset_votes(uuid) from public, anon;
grant  execute on function public.admin_reset_votes(uuid) to authenticated;
revoke execute on function public.is_admin() from public;
grant  execute on function public.is_admin() to anon, authenticated;

-- =====================================================================
--  STORAGE: bucket "media" para avatares, miniaturas y videos MP4
--  Lectura pública (URLs públicas). Subida/edición/borrado solo admin.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800,
        array['image/png','image/jpeg','image/webp','image/gif','image/avif','video/mp4','video/webm'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media_admin_select" on storage.objects;
create policy "media_admin_select" on storage.objects
  for select to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media_admin_insert" on storage.objects;
create policy "media_admin_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "media_admin_update" on storage.objects;
create policy "media_admin_update" on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media_admin_delete" on storage.objects;
create policy "media_admin_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_admin());
