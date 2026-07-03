-- =====================================================================
-- PIA Nutrición · Migración 0005
-- El trigger handle_new_user ahora lee `role` del signup metadata.
-- Sin esto, todos los usuarios nuevos entran como 'patient' (el default).
-- =====================================================================

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, lang, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'es',
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'patient')
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

-- =====================================================================
-- FIN. Ejecutar en SQL Editor de Supabase (proyecto fsotgwwfgiemdlhiuyjj).
-- =====================================================================
