-- =====================================================================
--  LUKAQUU AWARDS — DATOS INICIALES
--  1) Las 17 categorías oficiales: 8 datos de la comunidad (sin votación),
--     5 ternas de contenido y 3 menciones especiales (se votan) y el
--     agradecimiento a moderadores (sin votación ni ganador).
--  2) Nominados de DEMOSTRACIÓN (is_demo = true) para ver cómo se ve el
--     sitio. Se muestran con la etiqueta "DEMO" y se borran todos juntos
--     desde el panel: Configuración > "Eliminar datos de demostración".
--  Ejecutar DESPUÉS de 01_schema.sql. Se puede re-ejecutar sin duplicar.
-- =====================================================================

update public.event_settings set
  about_text = 'Los LukaQuu Awards llegan para celebrar los mejores momentos, las jugadas más increíbles, los fails más memorables y todo aquello que hace única a nuestra comunidad.

Una noche para reconocer a quienes hicieron historia, a quienes estuvieron presentes y a quienes convirtieron cada stream en un momento inolvidable.

Porque detrás de cada directo hay una comunidad que merece su reconocimiento.'
where id = true and about_text = '';

-- Las 17 categorías oficiales (renombra las de versiones anteriores si existen)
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

-- Nominados de demostración: solo se crean si la categoría está vacía.
do $d$
declare
  c record;
  i integer;
begin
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

-- Solo se votan las ternas de contenido y las menciones especiales.
update public.categories set voting_open = false where kind in ('community', 'mods');
