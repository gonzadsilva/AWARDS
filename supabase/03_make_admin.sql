-- =====================================================================
--  LUKAQUU AWARDS — DAR ACCESO DE ADMINISTRADOR
--  1) Primero creá tu usuario en Supabase > Authentication > Users >
--     "Add user" > "Create new user" (email + contraseña fuerte,
--     marcá "Auto Confirm User").
--  2) Reemplazá el email de abajo por el tuyo y ejecutá este script.
-- =====================================================================

insert into public.admins (user_id)
select id from auth.users where email = 'TU_EMAIL_AQUI@ejemplo.com'
on conflict (user_id) do nothing;

-- Verificación: debería devolver una fila con tu email.
select u.email, a.created_at
  from public.admins a
  join auth.users u on u.id = a.user_id;
