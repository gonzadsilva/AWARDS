-- =====================================================================
--  04 · Votación solo para categorías de clips
--  Ejecutar UNA vez en Supabase → SQL Editor si ya corriste 01_schema.sql
--  antes de este cambio. Es idempotente (se puede volver a ejecutar).
--  - cast_vote rechaza ('invalid') cualquier voto a categorías que no sean clips.
--  - Cierra la votación de las categorías de comunidad.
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

  -- 3) Solo se votan las categorías de clips; las de comunidad las elige el admin.
  --    ¿La votación está abierta? (global + categoría activa + categoría abierta)
  select (s.voting_open and c.is_active and c.voting_open), c.kind
    into v_open, v_kind
    from public.categories c
    cross join public.event_settings s
   where c.id = p_category_id;

  if v_open is null or v_kind is distinct from 'clip' then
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

update public.categories set voting_open = false where kind <> 'clip';
