-- =====================================================================
-- PIA Nutrición · Migración 0003
-- 1. Añade email a profiles y sincroniza desde auth.users
-- 2. Crea tabla patient_notes (historial fechado de notas clínicas)
-- =====================================================================

-- 1. email en profiles
alter table public.profiles add column if not exists email text;

-- Sincronizar emails de usuarios ya existentes
update public.profiles p
set email = (select email from auth.users where id = p.id)
where p.email is null;

-- Actualizar trigger para que los nuevos usuarios tengan email
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, lang, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    'es',
    new.email
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

-- 2. Historial de notas clínicas (reemplaza patients.notes como campo único)
create table if not exists public.patient_notes (
  id               uuid primary key default gen_random_uuid(),
  patient_id       uuid references public.patients(id) on delete cascade not null,
  nutritionist_id  uuid references public.profiles(id) not null,
  content          text not null,
  created_at       timestamptz default now() not null
);

alter table public.patient_notes enable row level security;

-- Solo el nutricionista que creó la nota puede verla/gestionarla
create policy patient_notes_rls on public.patient_notes
  for all
  using  (nutritionist_id = auth.uid())
  with check (nutritionist_id = auth.uid());

-- =====================================================================
-- FIN. Ejecutar en SQL Editor de Supabase.
-- =====================================================================
