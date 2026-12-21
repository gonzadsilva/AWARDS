-- =====================================================================
--  LUKAQUU AWARDS — DATOS INICIALES
--  1) Las 12 categorías oficiales.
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

insert into public.categories (slug, name, description, icon, kind, stat_label, sort_order) values
  ('suscriptor-del-ano', 'Suscriptor del año',
   'Reconocimiento al usuario que se destacó por su apoyo y participación como suscriptor durante el año.',
   'Star', 'community', 'Meses suscripto', 1),
  ('mayor-donador-de-suscripciones', 'Mayor donador de suscripciones del año',
   'Para el usuario que más suscripciones regaló durante el año.',
   'Gift', 'community', 'Suscripciones regaladas', 2),
  ('mayor-donador-de-kicks', 'Mayor donador de Kicks',
   'Reconocimiento al usuario que más Kicks donó durante el año.',
   'Coins', 'community', 'Kicks donados', 3),
  ('mas-horas-vistas', 'Usuario con más horas vistas',
   'Para el usuario que acumuló la mayor cantidad de horas de visualización del contenido del streamer.',
   'Clock', 'community', 'Horas vistas', 4),
  ('mas-mensajes-enviados', 'Usuario con más mensajes enviados',
   'Reconocimiento al usuario que más mensajes envió en el chat durante el año.',
   'MessagesSquare', 'community', 'Mensajes enviados', 5),
  ('mas-kicks-en-un-stream', 'Mayor cantidad de Kicks enviados en un solo stream',
   'Para el usuario que realizó la mayor donación de Kicks durante una única transmisión.',
   'Zap', 'community', 'Kicks en un stream', 6),
  ('mas-subs-regaladas-en-un-stream', 'Mayor cantidad de suscripciones regaladas en un solo stream',
   'Para el usuario que regaló la mayor cantidad de suscripciones durante una única transmisión.',
   'PartyPopper', 'community', 'Subs regaladas en un stream', 7),
  ('twittero-del-ano', 'Usuario twittero del año',
   'Para el usuario más activo, creativo o destacado en Twitter/X en relación con la comunidad de LuKaQuu.',
   'AtSign', 'community', 'Actividad en X', 8),
  ('clip-gracioso-del-ano', 'Clip gracioso del año',
   'Para el clip que protagonizó el momento más divertido y generó las mayores risas.',
   'Laugh', 'clip', null, 9),
  ('clip-fail-del-ano', 'Clip fail del año',
   'Para el clip que capturó el error, fracaso o momento más desastroso del año.',
   'Skull', 'clip', null, 10),
  ('clip-susto-del-ano', 'Clip susto del año',
   'Para el clip que tuvo el momento más inesperado, aterrador o sorprendente.',
   'Ghost', 'clip', null, 11),
  ('clip-troll-del-ano', 'Clip troll del año',
   'Para el clip que protagonizó la situación más troll, engañosa o divertida de la comunidad.',
   'VenetianMask', 'clip', null, 12)
on conflict (slug) do nothing;

-- Nominados de demostración: solo se crean si la categoría está vacía.
do $$
declare
  c record;
  i integer;
begin
  for c in select id, kind from public.categories loop
    if not exists (select 1 from public.nominees where category_id = c.id) then
      for i in 1..(case when c.kind = 'clip' then 4 else 5 end) loop
        insert into public.nominees (category_id, name, description, stat_value, sort_order, is_demo)
        values (
          c.id,
          case when c.kind = 'clip' then 'Clip demo ' || i else 'Nominado demo ' || i end,
          case when c.kind = 'clip'
               then 'Contenido de demostración. Reemplazá este clip desde el panel de administración.'
               else 'Participante de demostración. Reemplazalo desde el panel de administración.' end,
          case when c.kind = 'clip' then null else 'Dato demo' end,
          i,
          true
        );
      end loop;
    end if;
  end loop;
end $$;

-- Solo se votan las categorías de clips; las de comunidad las elige el admin.
update public.categories set voting_open = false where kind <> 'clip';
