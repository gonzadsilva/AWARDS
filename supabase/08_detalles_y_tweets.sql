-- =====================================================================
-- LUKAQUU AWARDS · 08 · Descripciones ocultas hasta el anuncio + tweets
-- ---------------------------------------------------------------------
-- Para una base que ya existía (después de 07_top3.sql).
-- Se puede ejecutar más de una vez.
--
-- ORDEN: primero publicá la versión nueva del sitio (commit + push) y
-- después ejecutá este archivo. La versión vieja del sitio pide todas las
-- columnas de los nominados y dejaría de cargar la home.
--
-- 1) Agrega el tweet de cada nominado (por ejemplo, en "El twittero del año").
-- 2) La descripción, la estadística y el tweet de un nominado dejan de ser
--    públicos hasta que se publica el ganador de su terna: ahí va el dato con
--    el que compite cada uno, y mostrarlo antes revelaría el resultado.
--    El público los lee con public.list_nominees(), que los entrega vacíos
--    mientras la terna no esté anunciada. El admin los ve siempre.
-- =====================================================================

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
