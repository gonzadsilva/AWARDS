-- =====================================================================
--  05 · Nuevas ternas: datos de la comunidad, ternas de contenido,
--       menciones especiales y agradecimiento a moderadores.
--  Ejecutar UNA vez en Supabase → SQL Editor. Es idempotente: se puede
--  volver a ejecutar sin duplicar nada.
--
--  1. Habilita los tipos nuevos: 'mention' (se vota) y 'mods' (sin votación ni ganador).
--  2. cast_vote acepta votos SOLO en 'clip' y 'mention'.
--  3. Renombra las 12 categorías anteriores a su equivalente nuevo
--     (conservan nominados, votos y ganador) y crea las que faltan.
--  4. Carga los nominados de "Streamer del año".
--  5. Si todavía tenés datos de demostración, agrega nominados DEMO a las
--     categorías nuevas que quedaron vacías (se borran desde Configuración).
-- =====================================================================

-- 1) Tipos de categoría
alter table public.categories drop constraint if exists categories_kind_check;
alter table public.categories add constraint categories_kind_check
  check (kind in ('community', 'clip', 'mention', 'mods'));

-- 2) Votación: solo ternas de contenido y menciones especiales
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

-- 3 y 4) Catálogo de categorías + Streamer del año
do $m$
declare
  r record;
begin
  for r in
    select * from (values
      ('suscriptor-del-ano', 'suscriptor-del-ano', 'Suscriptor del año', 'El suscriptor con más meses acumulados en el año.', 'Star', 'community', 'Meses suscripto', 1),
      ('mayor-donador-de-suscripciones', 'subeador-del-ano', 'Subeador del año', 'Quién más subs regaló a otros durante el año.', 'Gift', 'community', 'Subs regaladas', 2),
      ('mayor-donador-de-kicks', 'kickero-del-ano', 'Kickero del año', 'Quién más Kicks donó en el año.', 'Coins', 'community', 'Kicks donados', 3),
      ('mas-horas-vistas', 'viewer-mas-fiel', 'Viewer más fiel', 'Quién acumuló más horas vistas en el canal.', 'Clock', 'community', 'Horas vistas', 4),
      ('mas-mensajes-enviados', 'chatter-del-ano', 'Chatter del año', 'Quién envió más mensajes en el chat.', 'MessagesSquare', 'community', 'Mensajes enviados', 5),
      ('mas-kicks-en-un-stream', 'kickero-unico', 'Kickero único', 'Quién donó más Kicks en un único stream (no en el acumulado anual).', 'Zap', 'community', 'Kicks en un stream', 6),
      ('twittero-del-ano', 'twittero-del-ano', 'El twittero del año', 'Quién más escribió o interactuó sobre LuKaQuu y el canal en X.', 'AtSign', 'community', 'Interacciones en X', 7),
      ('mas-subs-regaladas-en-un-stream', 'subeador-unico', 'Subeador único', 'Quién regaló más subs en un único stream (no en el acumulado anual).', 'PartyPopper', 'community', 'Subs en un stream', 8),
      ('clip-gracioso-del-ano', 'mejor-clip-del-ano', 'Mejor clip del año', 'El clip más gracioso del canal en el año.', 'Laugh', 'clip', null, 9),
      ('clip-susto-del-ano', 'susto-del-ano', 'El susto del año', 'El clip con el susto más grande: terror, jumpscares y sustos reales en cámara.', 'Ghost', 'clip', null, 10),
      ('clip-fail-del-ano', 'fail-del-ano', 'El fail del año', 'El fail más memorable del canal.', 'Skull', 'clip', null, 11),
      (null, 'stream-goty', 'Stream GOTY', 'El fragmento destacado del stream en el que mejor la pasó la comunidad.', 'Gamepad2', 'clip', null, 12),
      ('clip-troll-del-ano', 'troleo-del-ano', 'El troleo del año', 'El clip del mejor troleo del año.', 'VenetianMask', 'clip', null, 13),
      (null, 'chatter-mas-gracioso', 'Chatter más gracioso', 'El miembro del chat con los mensajes más graciosos del año.', 'Smile', 'mention', null, 14),
      (null, 'bardero-del-ano', 'Bardero del año', 'Quién más bardea a LuKaQuu o más quilombo arma en el chat (en joda).', 'Flame', 'mention', null, 15),
      (null, 'streamer-del-ano', 'Streamer del año', 'El mejor streamer del año entre los nominados.', 'Mic', 'mention', null, 16),
      (null, 'moderadores', 'Moderadores', 'Un agradecimiento a todos los moderadores por bancar los streams todo el año.', 'ShieldCheck', 'mods', null, 17)
    ) as t(old_slug, slug, name, description, icon, kind, stat_label, sort_order)
  loop
    if exists (select 1 from public.categories where slug = r.slug) then
      update public.categories
         set name = r.name, description = r.description, icon = r.icon, kind = r.kind,
             stat_label = r.stat_label, sort_order = r.sort_order
       where slug = r.slug;
    elsif r.old_slug is not null and exists (select 1 from public.categories where slug = r.old_slug) then
      -- Renombra la categoría anterior: conserva su id, nominados, votos y ganador.
      update public.categories
         set slug = r.slug, name = r.name, description = r.description, icon = r.icon, kind = r.kind,
             stat_label = r.stat_label, sort_order = r.sort_order
       where slug = r.old_slug;
    else
      insert into public.categories (slug, name, description, icon, kind, stat_label, sort_order)
      values (r.slug, r.name, r.description, r.icon, r.kind, r.stat_label, r.sort_order);
    end if;
  end loop;
end
$m$;

-- Las que no se votan quedan cerradas
update public.categories set voting_open = false where kind in ('community', 'mods');

-- Nominados de "Streamer del año" (solo si la categoría está vacía)
insert into public.nominees (category_id, name, sort_order, is_demo)
select c.id, v.name, v.ord, false
  from public.categories c
 cross join (values ('Spreen', 1), ('Davo', 2), ('Coker', 3), ('Goncho', 4), ('LuKaQuu', 5)) as v(name, ord)
 where c.slug = 'streamer-del-ano'
   and not exists (select 1 from public.nominees n where n.category_id = c.id);

-- 5) DEMO en categorías nuevas vacías, solo si todavía usás datos de demostración
do $d$
declare
  c record;
  i integer;
begin
  if not exists (select 1 from public.nominees where is_demo) then
    return;
  end if;
  for c in select id, kind from public.categories loop
    if not exists (select 1 from public.nominees where category_id = c.id) then
      for i in 1..(case c.kind when 'community' then 5 when 'mods' then 6 else 4 end) loop
        insert into public.nominees (category_id, name, description, stat_value, sort_order, is_demo)
        values (
          c.id,
          case c.kind when 'clip' then 'Clip demo ' when 'mention' then 'Candidato demo '
                      when 'mods' then 'Moderador demo ' else 'Nominado demo ' end || i,
          case c.kind when 'clip' then 'Contenido de demostración. Reemplazá este clip desde el panel de administración.'
                      else 'Participante de demostración. Reemplazalo desde el panel de administración.' end,
          case when c.kind = 'community' then 'Dato demo' else null end,
          i,
          true
        );
      end loop;
    end if;
  end loop;
end
$d$;

-- Verificación: tiene que listar las 17 categorías en orden
select sort_order, kind, slug, name, voting_open
  from public.categories order by sort_order;
