-- =====================================================================
-- LUKAQUU AWARDS · 10 · Protección anti-bots en la votación (Cloudflare Turnstile)
-- ---------------------------------------------------------------------
-- Para una base que ya existía (después de 09_gala_en_vivo.sql).
-- Se puede ejecutar más de una vez.
--
-- Cómo funciona (sin pedir ningún dato personal):
--   1. Antes de votar, el navegador resuelve el desafío de Turnstile
--      (casi siempre invisible).
--   2. La función de Netlify /.netlify/functions/vote-pass lo verifica con
--      Cloudflare y entrega un "pase" firmado, válido 2 horas y atado al
--      identificador anónimo de ese navegador (no sirve para otro).
--   3. cast_vote() comprueba la firma del pase con un secreto compartido.
--   El pase no guarda IP ni nada que identifique a la persona.
--
-- Mientras la protección no esté ACTIVADA (desde el panel → Votaciones),
-- un pase faltante o inválido no bloquea el voto: así se puede configurar
-- y probar sin cortar la votación. Pasos completos en el README.
--
-- Al final, este archivo muestra el secreto que hay que copiar en Netlify
-- (variable VOTE_PASS_SECRET). No lo compartas con nadie.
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
