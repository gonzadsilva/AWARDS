-- =====================================================================
-- LUKAQUU AWARDS · 09 · Ganadores publicados en vivo desde la presentación
-- ---------------------------------------------------------------------
-- Para una base que ya existía (después de 08_detalles_y_tweets.sql).
-- Se puede ejecutar más de una vez.
--
-- ORDEN: primero publicá la versión nueva del sitio (commit + push) y
-- después ejecutá este archivo.
--
-- 1) Los ganadores YA NO se publican solos al cerrar las votaciones.
--    Se publican de a uno cuando el admin los revela en el modo
--    presentación (o a mano desde el panel, pestaña Ganadores).
--    Así nadie ve un ganador en la web antes de que LuKaQuu lo anuncie.
--    · Con las votaciones abiertas no se puede publicar nada.
--    · Si se reabren las votaciones, los ganadores vuelven a ocultarse.
--    · La primera vez que se ejecuta este archivo se ocultan los ganadores
--      que ya estuvieran publicados (para revelarlos en la gala).
-- 2) "La gala está en vivo": interruptor que el admin prende desde la
--    presentación o el panel. La web muestra el aviso con el link al
--    stream y busca ganadores nuevos más seguido.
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
