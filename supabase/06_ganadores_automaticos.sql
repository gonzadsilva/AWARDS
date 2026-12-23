-- =====================================================================
--  06 · Ganadores automáticos
--  Ejecutar UNA vez en Supabase → SQL Editor (después de 01 y 05).
--  Es idempotente: se puede volver a ejecutar sin romper nada.
--
--  · Ternas votadas (clips y menciones especiales): el ganador lo calcula
--    el servidor con los votos (el nominado más votado) apenas se cierra
--    la votación de esa terna. El admin no lo elige.
--  · Empate en el primer puesto (o terna sin votos): la terna queda sin
--    ganador hasta que el admin desempata, eligiendo SOLO entre los empatados.
--  · Datos de la comunidad: el ganador lo sigue eligiendo el admin a mano.
--  · Moderadores: nunca tienen ganador.
--  · Publicación automática: TODOS los ganadores se hacen públicos cuando
--    terminan las votaciones (interruptor general cerrado o todas las ternas
--    votables cerradas). Si se reabren, vuelven a ocultarse.
--  · Los conteos de votos siguen siendo privados: el público solo ve
--    quién ganó, recién cuando se publica.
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

  -- Publicación automática: se ve recién cuando terminan las votaciones.
  new.revealed := new.nominee_id is not null and coalesce(v_active, false) and private.voting_finished();
  if not new.revealed then
    new.revealed_at := null;
  elsif tg_op = 'INSERT' then
    new.revealed_at := now();
  elsif old.revealed and old.nominee_id is not distinct from new.nominee_id then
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

-- Al reiniciar votos también se borran los desempates de esas ternas.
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

-- Permisos
revoke execute on function private.voting_finished() from public, anon, authenticated;
revoke execute on function private.vote_leaders(uuid) from public, anon, authenticated;
revoke execute on function private.sync_winners() from public, anon, authenticated;
revoke execute on function public.admin_break_tie(uuid, uuid) from public, anon;
grant  execute on function public.admin_break_tie(uuid, uuid) to authenticated;
revoke execute on function public.admin_reset_votes(uuid) from public, anon;
grant  execute on function public.admin_reset_votes(uuid) to authenticated;

-- Aplica las reglas nuevas a los datos actuales.
select private.sync_winners();
