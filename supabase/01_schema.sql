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
-- Ganadores oficiales. Ternas votadas: los calcula el servidor con los votos.
-- Datos de la comunidad: los elige el organizador, con un podio opcional (2° y 3°).
-- Solo son públicos cuando revealed = true.
-- ---------------------------------------------------------------------
create table if not exists public.winners (
  category_id  uuid primary key references public.categories (id) on delete cascade,
  nominee_id   uuid,
  second_id    uuid,
  third_id     uuid,
  revealed     boolean not null default false,
  revealed_at  timestamptz,
  updated_at   timestamptz not null default now(),
  foreign key (nominee_id, category_id)
    references public.nominees (id, category_id) on delete set null (nominee_id)
);

-- Podio (2° y 3° puesto) para bases creadas antes de que existiera.
alter table public.winners add column if not exists second_id uuid;
alter table public.winners add column if not exists third_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'winners_second_fk') then
    alter table public.winners add constraint winners_second_fk
      foreign key (second_id, category_id) references public.nominees (id, category_id) on delete set null (second_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'winners_third_fk') then
    alter table public.winners add constraint winners_third_fk
      foreign key (third_id, category_id) references public.nominees (id, category_id) on delete set null (third_id);
  end if;
end $$;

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

-- Reglas de publicación y ganadores automáticos: ver "GANADORES AUTOMÁTICOS" más abajo.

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

-- ---------------------------------------------------------------------
-- Detalles de los nominados (descripción, estadística y tweet): ocultos al
-- público hasta que se publica el ganador de su terna (ver 08_detalles_y_tweets.sql).
-- ---------------------------------------------------------------------
alter table public.nominees add column if not exists tweet_url text;
alter table public.nominees drop constraint if exists nominees_tweet_url_check;
alter table public.nominees add constraint nominees_tweet_url_check check (
  tweet_url is null or (
    char_length(tweet_url) <= 300
    and tweet_url ~* '^https://(www\.|mobile\.)?(x|twitter)\.com/[a-z0-9_]{1,15}/status(es)?/[0-9]{1,25}'
  )
);
comment on column public.nominees.tweet_url is 'Link del tweet con el que compite (opcional). Público solo al anunciar la terna.';

-- Columnas que cualquiera puede leer directo de la tabla. description,
-- stat_value y tweet_url quedan afuera: se leen con list_nominees().
-- (Si en el futuro se agrega una columna pública, sumala a esta lista.)
revoke select on public.nominees from anon, authenticated;
grant select (id, category_id, name, avatar_url, video_type, video_url, thumbnail_url, sort_order, is_demo, created_at, updated_at)
  on public.nominees to anon, authenticated;

create or replace function public.list_nominees()
returns table (
  id uuid,
  category_id uuid,
  name text,
  description text,
  avatar_url text,
  stat_value text,
  video_type text,
  video_url text,
  thumbnail_url text,
  tweet_url text,
  sort_order integer,
  is_demo boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.category_id, n.name,
         case when v.shown then n.description else '' end,
         n.avatar_url,
         case when v.shown then n.stat_value end,
         n.video_type, n.video_url, n.thumbnail_url,
         case when v.shown then n.tweet_url end,
         n.sort_order, n.is_demo
    from public.nominees n
    join public.categories c on c.id = n.category_id
    cross join (select public.is_admin() as is_admin) a
    cross join lateral (
      select (
        a.is_admin
        or c.kind = 'mods'
        or exists (select 1 from public.winners w where w.category_id = n.category_id and w.revealed)
      ) as shown
    ) v
   where a.is_admin or c.is_active
   order by n.sort_order, n.name;
$$;

revoke all on function public.list_nominees() from public;
grant execute on function public.list_nominees() to anon, authenticated;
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
    delete from private.tiebreaks where true;
    delete from public.votes where true;
    get diagnostics v_deleted = row_count;
    delete from private.vote_rate_limits where true;
  else
    delete from private.tiebreaks where category_id = p_category_id;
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
--  GANADORES AUTOMÁTICOS
--  · Ternas votadas (clip/mention): ganador = el más votado, calculado por
--    el servidor al cerrarse la votación. Empate o sin votos: desempata el
--    admin con admin_break_tie(), solo entre los empatados.
--  · Datos de la comunidad: el admin elige el ganador. Moderadores: sin ganador.
--  · Se publica cuando el admin lo revela en la presentación (ver más abajo).
-- =====================================================================
-- Desempates elegidos por el admin (privado: no se expone por la API).
create table if not exists private.tiebreaks (
  category_id uuid primary key references public.categories (id) on delete cascade,
  nominee_id  uuid not null,
  created_at  timestamptz not null default now(),
  foreign key (nominee_id, category_id) references public.nominees (id, category_id) on delete cascade
);

-- ¿Terminaron las votaciones? (misma regla que usa la página)
create or replace function private.voting_finished()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select not s.voting_open from public.event_settings s limit 1), false)
      or (
        exists (select 1 from public.categories c where c.is_active and c.kind in ('clip', 'mention'))
        and not exists (select 1 from public.categories c where c.is_active and c.kind in ('clip', 'mention') and c.voting_open)
      );
$$;

-- Nominados con más votos de una categoría (más de uno = empate; sin votos = empatan todos).
create or replace function private.vote_leaders(p_category_id uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  with counts as (
    select n.id, count(v.id) as n_votes
      from public.nominees n
      left join public.votes v on v.nominee_id = n.id and v.category_id = n.category_id
     where n.category_id = p_category_id
     group by n.id
  )
  select coalesce(array_agg(id order by id), '{}'::uuid[])
    from counts
   where n_votes = (select max(n_votes) from counts);
$$;

-- Reglas de la tabla de ganadores (reemplaza la versión anterior).
create or replace function private.winners_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind   text;
  v_active boolean;
begin
  select c.kind, c.is_active into v_kind, v_active
    from public.categories c where c.id = new.category_id;

  if v_kind = 'mods' then
    -- Los moderadores reciben un agradecimiento, no un premio.
    new.nominee_id := null;
  elsif v_kind in ('clip', 'mention')
        and new.nominee_id is not null
        and coalesce(current_setting('lkq.winners_sync', true), '') <> 'on' then
    if tg_op = 'INSERT' or new.nominee_id is distinct from old.nominee_id then
      raise exception 'El ganador de esta terna se calcula automáticamente con los votos.'
        using errcode = '42501';
    end if;
  end if;

  -- Podio: solo en los datos de la comunidad, y sin repetir nominados.
  if v_kind is distinct from 'community' then
    new.second_id := null;
    new.third_id := null;
  elsif (new.nominee_id is not null and (new.nominee_id = new.second_id or new.nominee_id = new.third_id))
        or (new.second_id is not null and new.second_id = new.third_id) then
    raise exception 'Un mismo nominado no puede ocupar dos puestos del podio.'
      using errcode = '23514';
  end if;

  -- Publicación automática: se ve recién cuando terminan las votaciones.
  new.revealed := new.nominee_id is not null and coalesce(v_active, false) and private.voting_finished();
  if not new.revealed then
    new.revealed_at := null;
  elsif tg_op = 'INSERT' then
    new.revealed_at := now();
  elsif old.revealed
        and old.nominee_id is not distinct from new.nominee_id
        and old.second_id is not distinct from new.second_id
        and old.third_id is not distinct from new.third_id then
    new.revealed_at := old.revealed_at;
  else
    new.revealed_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists trg_winners_guard on public.winners;
create trigger trg_winners_guard before insert or update on public.winners
  for each row execute function private.winners_guard();

-- Recalcula los ganadores de las ternas votadas y la publicación de todos.
create or replace function private.sync_winners()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r         record;
  v_global  boolean;
  v_leaders uuid[];
  v_pick    uuid;
begin
  select s.voting_open into v_global from public.event_settings s limit 1;
  perform set_config('lkq.winners_sync', 'on', true);

  for r in select c.id, c.voting_open from public.categories c where c.kind in ('clip', 'mention') loop
    if coalesce(v_global, true) and r.voting_open then
      -- Votación abierta: todavía no hay ganador (y se olvida cualquier desempate viejo).
      update public.winners set nominee_id = null where category_id = r.id and nominee_id is not null;
      delete from private.tiebreaks where category_id = r.id;
    else
      v_leaders := private.vote_leaders(r.id);
      if coalesce(array_length(v_leaders, 1), 0) = 1 then
        v_pick := v_leaders[1];
      else
        select t.nominee_id into v_pick from private.tiebreaks t
         where t.category_id = r.id and t.nominee_id = any (v_leaders);
      end if;

      if v_pick is not null then
        insert into public.winners (category_id, nominee_id) values (r.id, v_pick)
        on conflict (category_id) do update set nominee_id = excluded.nominee_id;
      else
        update public.winners set nominee_id = null where category_id = r.id and nominee_id is not null;
      end if;
      v_pick := null;
    end if;
  end loop;

  -- Re-evalúa la publicación de todos los ganadores (lo decide winners_guard).
  update public.winners set revealed = revealed where true;

  perform set_config('lkq.winners_sync', '', true);
end;
$$;

create or replace function private.trg_sync_winners()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.sync_winners();
  return null;
end;
$$;

-- Se recalcula solo cuando cambia algo que puede afectar al resultado.
drop trigger if exists trg_sync_winners_settings on public.event_settings;
create trigger trg_sync_winners_settings after update on public.event_settings
  for each statement execute function private.trg_sync_winners();
drop trigger if exists trg_sync_winners_categories on public.categories;
create trigger trg_sync_winners_categories after insert or update or delete on public.categories
  for each statement execute function private.trg_sync_winners();
drop trigger if exists trg_sync_winners_nominees on public.nominees;
create trigger trg_sync_winners_nominees after insert or update or delete on public.nominees
  for each statement execute function private.trg_sync_winners();
drop trigger if exists trg_sync_winners_votes on public.votes;
create trigger trg_sync_winners_votes after delete on public.votes
  for each statement execute function private.trg_sync_winners();

-- Desempate: solo el admin, solo con la votación cerrada y solo entre los empatados.
-- Pasar p_nominee_id = null para deshacer el desempate.
create or replace function public.admin_break_tie(p_category_id uuid, p_nominee_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_kind    text;
  v_open    boolean;
  v_leaders uuid[];
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  select c.kind, (s.voting_open and c.voting_open) into v_kind, v_open
    from public.categories c cross join public.event_settings s
   where c.id = p_category_id;

  if v_kind is null or v_kind not in ('clip', 'mention') then
    return 'invalid';
  end if;
  if v_open then
    return 'voting_open';
  end if;

  if p_nominee_id is null then
    delete from private.tiebreaks where category_id = p_category_id;
  else
    v_leaders := private.vote_leaders(p_category_id);
    if coalesce(array_length(v_leaders, 1), 0) < 2 then
      return 'no_tie';
    end if;
    if not (p_nominee_id = any (v_leaders)) then
      return 'not_tied';
    end if;
    insert into private.tiebreaks (category_id, nominee_id) values (p_category_id, p_nominee_id)
    on conflict (category_id) do update set nominee_id = excluded.nominee_id, created_at = now();
  end if;

  perform private.sync_winners();
  return 'ok';
end;
$$;

-- Permisos
revoke execute on function private.voting_finished() from public, anon, authenticated;
revoke execute on function private.vote_leaders(uuid) from public, anon, authenticated;
revoke execute on function private.sync_winners() from public, anon, authenticated;
revoke execute on function public.admin_break_tie(uuid, uuid) from public, anon;
grant  execute on function public.admin_break_tie(uuid, uuid) to authenticated;

-- Aplica las reglas nuevas a los datos actuales.
select private.sync_winners();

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

-- =====================================================================
--  GANADORES PUBLICADOS EN VIVO DESDE LA PRESENTACIÓN (ver 09_gala_en_vivo.sql)
--  Los ganadores no se publican solos: los publica el admin al revelarlos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 2) Interruptor de la gala en vivo (público: lo lee la home)
-- ---------------------------------------------------------------------
alter table public.event_settings add column if not exists live_now boolean not null default false;
comment on column public.event_settings.live_now is 'La gala se está transmitiendo ahora (la web muestra el aviso y actualiza los ganadores en vivo).';

-- ---------------------------------------------------------------------
-- 1) Reglas de la tabla de ganadores (reemplaza la versión de 07)
-- ---------------------------------------------------------------------
create or replace function private.winners_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind    text;
  v_active  boolean;
  v_want    boolean;
  v_allowed boolean;
begin
  select c.kind, c.is_active into v_kind, v_active
    from public.categories c where c.id = new.category_id;

  if v_kind = 'mods' then
    -- Los moderadores reciben un agradecimiento, no un premio.
    new.nominee_id := null;
  elsif v_kind in ('clip', 'mention')
        and new.nominee_id is not null
        and coalesce(current_setting('lkq.winners_sync', true), '') <> 'on' then
    if tg_op = 'INSERT' or new.nominee_id is distinct from old.nominee_id then
      raise exception 'El ganador de esta terna se calcula automáticamente con los votos.'
        using errcode = '42501';
    end if;
  end if;

  -- Podio: solo en los datos de la comunidad, y sin repetir nominados.
  if v_kind is distinct from 'community' then
    new.second_id := null;
    new.third_id := null;
  elsif (new.nominee_id is not null and (new.nominee_id = new.second_id or new.nominee_id = new.third_id))
        or (new.second_id is not null and new.second_id = new.third_id) then
    raise exception 'Un mismo nominado no puede ocupar dos puestos del podio.'
      using errcode = '23514';
  end if;

  -- Publicación: SOLO la cambia admin_publish_winner() (la presentación o el
  -- panel). Cualquier otra escritura conserva el estado que ya tenía.
  if coalesce(current_setting('lkq.winners_publish', true), '') = 'on' then
    v_want := coalesce(new.revealed, false);
  elsif tg_op = 'INSERT' then
    v_want := false;
  else
    v_want := coalesce(old.revealed, false);
  end if;
  -- Nunca con las votaciones abiertas, sin ganador o con la terna oculta.
  v_allowed := new.nominee_id is not null and coalesce(v_active, false) and private.voting_finished();
  new.revealed := v_want and v_allowed;

  if not new.revealed then
    new.revealed_at := null;
  elsif tg_op = 'INSERT' or not old.revealed then
    new.revealed_at := now();
  elsif old.nominee_id is not distinct from new.nominee_id
        and old.second_id is not distinct from new.second_id
        and old.third_id is not distinct from new.third_id then
    new.revealed_at := old.revealed_at;
  else
    new.revealed_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function private.winners_guard() from public, anon, authenticated;

-- Publica (u oculta) el ganador de una terna.
-- Devuelve 'ok' | 'not_ready' (sin ganador definido o votaciones abiertas) | 'invalid'.
create or replace function public.admin_publish_winner(p_category_id uuid, p_publish boolean default true)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_kind     text;
  v_revealed boolean;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  select c.kind into v_kind from public.categories c where c.id = p_category_id;
  if v_kind is null or v_kind = 'mods' then
    return 'invalid';
  end if;

  perform set_config('lkq.winners_publish', 'on', true);
  update public.winners set revealed = coalesce(p_publish, false)
   where category_id = p_category_id
  returning revealed into v_revealed;
  perform set_config('lkq.winners_publish', '', true);

  if coalesce(p_publish, false) and not coalesce(v_revealed, false) then
    return 'not_ready';
  end if;
  return 'ok';
end;
$$;

-- Publica (u oculta) todos los ganadores definidos. Devuelve cuántos quedan publicados.
create or replace function public.admin_publish_all_winners(p_publish boolean default true)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  perform set_config('lkq.winners_publish', 'on', true);
  update public.winners set revealed = coalesce(p_publish, false) where true;
  perform set_config('lkq.winners_publish', '', true);
  select count(*) into v_count from public.winners where revealed;
  return v_count;
end;
$$;

revoke execute on function public.admin_publish_winner(uuid, boolean) from public, anon;
grant  execute on function public.admin_publish_winner(uuid, boolean) to authenticated;
revoke execute on function public.admin_publish_all_winners(boolean) from public, anon;
grant  execute on function public.admin_publish_all_winners(boolean) to authenticated;

-- La primera vez: se ocultan los ganadores que ya estaban publicados
-- automáticamente, para revelarlos en la gala. (Las siguientes veces no
-- toca nada, así se puede volver a ejecutar en plena gala sin problemas.)
do $$
begin
  if not exists (select 1 from private.app_secrets where key = 'winners_publish_mode') then
    perform set_config('lkq.winners_publish', 'on', true);
    update public.winners set revealed = false where revealed;
    perform set_config('lkq.winners_publish', '', true);
    insert into private.app_secrets (key, value) values ('winners_publish_mode', 'presentation');
  end if;
end $$;

-- =====================================================================
--  ANTI-BOTS EN LA VOTACIÓN: Cloudflare Turnstile (ver 10_antibots.sql)
-- =====================================================================

-- Secreto compartido con la función de Netlify (se genera una sola vez).
insert into private.app_secrets (key, value)
values ('vote_pass_secret', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

-- ¿El pase es válido para este identificador anónimo?
-- Formato: v1.<vence (segundos unix)>.<hmac-sha256 hex de "<vence>.<sha256(token)>">
create or replace function private.valid_vote_pass(p_pass text, p_voter_token text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_parts  text[];
  v_exp    bigint;
  v_now    bigint := extract(epoch from now())::bigint;
begin
  select value into v_secret from private.app_secrets where key = 'vote_pass_secret';
  if v_secret is null or p_pass is null or p_voter_token is null or char_length(p_pass) > 200 then
    return false;
  end if;
  v_parts := string_to_array(p_pass, '.');
  if coalesce(array_length(v_parts, 1), 0) <> 3 or v_parts[1] <> 'v1'
     or v_parts[2] !~ '^[0-9]{10,12}$' or v_parts[3] !~ '^[0-9a-f]{64}$' then
    return false;
  end if;
  v_exp := v_parts[2]::bigint;
  if v_exp < v_now or v_exp > v_now + 3 * 3600 then
    return false;
  end if;
  return v_parts[3] = encode(extensions.hmac(
    v_parts[2] || '.' || encode(extensions.digest(p_voter_token, 'sha256'), 'hex'),
    v_secret, 'sha256'), 'hex');
end;
$$;
revoke execute on function private.valid_vote_pass(text, text) from public, anon, authenticated;

-- cast_vote con el pase anti-bots (reemplaza la versión de 3 parámetros).
drop function if exists public.cast_vote(uuid, uuid, text);
create or replace function public.cast_vote(
  p_category_id uuid,
  p_nominee_id  uuid,
  p_voter_token text,
  p_pass        text default null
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

  -- 2b) Anti-bots: con la protección activada, hace falta un pase válido.
  if exists (select 1 from private.app_secrets where key = 'vote_pass_required' and value = 'on')
     and not private.valid_vote_pass(p_pass, p_voter_token) then
    return 'captcha';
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
revoke execute on function public.cast_vote(uuid, uuid, text, text) from public;
grant  execute on function public.cast_vote(uuid, uuid, text, text) to anon, authenticated;

-- Panel: estado de la protección. Nunca devuelve el secreto.
create or replace function public.admin_vote_protection()
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return json_build_object(
    'ready', exists (select 1 from private.app_secrets where key = 'vote_pass_secret'),
    'required', exists (select 1 from private.app_secrets where key = 'vote_pass_required' and value = 'on')
  );
end;
$$;

-- Panel: prueba un pase recién obtenido (para activar la protección sin miedo).
create or replace function public.admin_check_vote_pass(p_pass text, p_voter_token text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return private.valid_vote_pass(p_pass, p_voter_token);
end;
$$;

-- Panel: activar / desactivar la protección.
create or replace function public.admin_set_vote_protection(p_required boolean)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if coalesce(p_required, false) and not exists (select 1 from private.app_secrets where key = 'vote_pass_secret') then
    return 'not_ready';
  end if;
  insert into private.app_secrets (key, value) values ('vote_pass_required', case when p_required then 'on' else 'off' end)
  on conflict (key) do update set value = excluded.value;
  return 'ok';
end;
$$;

revoke execute on function public.admin_vote_protection() from public, anon;
grant  execute on function public.admin_vote_protection() to authenticated;
revoke execute on function public.admin_check_vote_pass(text, text) from public, anon;
grant  execute on function public.admin_check_vote_pass(text, text) to authenticated;
revoke execute on function public.admin_set_vote_protection(boolean) from public, anon;
grant  execute on function public.admin_set_vote_protection(boolean) to authenticated;

-- Copiá este valor en Netlify → Site configuration → Environment variables
-- como VOTE_PASS_SECRET (ver README). Es privado: no lo publiques.
select value as "VOTE_PASS_SECRET (copiar en Netlify)" from private.app_secrets where key = 'vote_pass_secret';
