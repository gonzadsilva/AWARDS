-- =====================================================================
-- LUKAQUU AWARDS · 07 · Top 3 (podio) en los datos de la comunidad
-- ---------------------------------------------------------------------
-- Para una base que ya existía (después de 06_ganadores_automaticos.sql).
-- Se puede ejecutar más de una vez.
--
-- Agrega el 2° y 3° puesto a los ganadores. Solo los datos de la comunidad
-- pueden tener podio (los elige el admin); en las ternas votadas y en los
-- moderadores quedan siempre vacíos. Como el resto del ganador, solo son
-- públicos cuando el premio ya se publicó (al terminar las votaciones).
-- =====================================================================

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

comment on column public.winners.second_id is 'Segundo puesto (solo datos de la comunidad, opcional).';
comment on column public.winners.third_id is 'Tercer puesto (solo datos de la comunidad, opcional).';

-- Reglas de la tabla de ganadores (reemplaza la versión de 06, sumando el podio).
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

revoke execute on function private.winners_guard() from public, anon, authenticated;

-- Re-evalúa las filas existentes con la regla nueva.
update public.winners set revealed = revealed where true;
