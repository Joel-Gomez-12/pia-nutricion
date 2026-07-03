-- =====================================================================
-- PIA Nutrición · Migración inicial
-- Postgres / Supabase. Ejecutar en SQL Editor o vía MCP de Supabase.
-- RLS activada en TODAS las tablas. REVISAR Y TESTEAR con 2 usuarios.
-- =====================================================================

-- ---------- TABLAS ----------

create table if not exists public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  logo_url text,
  primary_color text default '#4A8B3B',
  created_at timestamptz default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'patient' check (role in ('nutritionist','patient')),
  full_name text,
  lang text not null default 'es',
  clinic_id uuid references public.clinics(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete cascade,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  nutritionist_id uuid references auth.users(id) on delete set null,
  goal text,
  target_kcal int,
  weight_kg numeric,
  activity_level text,
  intolerances text[] default '{}',
  notes text,                       -- notas privadas del profesional
  created_at timestamptz default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  type text not null check (type in ('diet','exercise','treatment')),
  active boolean default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  day_of_week int, slot text, name text not null,
  kcal int, protein_g int, tags text[] default '{}', time text, sort int default 0
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  name text not null, detail text,
  intensity text default 'suave',   -- la IA solo propone actividad suave/segura
  sort int default 0
);

create table if not exists public.treatments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  name text not null, dose text, schedule_group text, time text, sort int default 0
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  category text not null, label text not null, body text,
  time text, enabled boolean default true, goto text, sub text, sort int default 0
);

create table if not exists public.progress_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  date date default current_date, weight_kg numeric, adherence int, note text
);

-- RECETARIO del profesional (fuente de la IA)
create table if not exists public.professional_recipes (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  ingredients text[] default '{}',
  steps text[] default '{}',
  kcal int, protein_g int,
  tags text[] default '{}',         -- p.ej. {'nolactose','nogluten'}
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- CONSEJOS del profesional (fuente de la IA)
create table if not exists public.tips (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  title text not null, body text, category text, tags text[] default '{}',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- CHECK-IN DIARIO (registro de adherencia; el cliente lo crea cada mañana sobre ayer)
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  date date not null default current_date,
  adherence int,                 -- % de tareas cumplidas
  mood int,                      -- 1..4 estado de animo
  note text,                     -- mensaje opcional para el nutricionista
  details jsonb,                 -- detalle por categoria (comidas, ejercicio, tratamiento, agua)
  created_at timestamptz default now(),
  unique (patient_id, date)
);

-- CHAT DIRECTO cliente <-> nutricionista (usar Supabase Realtime)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  sender_role text not null check (sender_role in ('patient','nutritionist')),
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz default now(),
  read_at timestamptz
);

-- ---------- FUNCIONES AUXILIARES (SECURITY DEFINER, evitan recursión RLS) ----------

create or replace function public.my_role() returns text
  language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.my_clinic_id() returns uuid
  language sql stable security definer set search_path = public as
$$ select clinic_id from public.profiles where id = auth.uid() $$;

create or replace function public.my_patient_id() returns uuid
  language sql stable security definer set search_path = public as
$$ select id from public.patients where profile_id = auth.uid() $$;

create or replace function public.owns_patient(p uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists(
     select 1 from public.patients pt
     where pt.id = p and pt.clinic_id = public.my_clinic_id() and public.my_role()='nutritionist'
   ) $$;

create or replace function public.plan_patient(pl uuid) returns uuid
  language sql stable security definer set search_path = public as
$$ select patient_id from public.plans where id = pl $$;

-- ---------- RLS ----------
alter table public.clinics              enable row level security;
alter table public.profiles             enable row level security;
alter table public.patients             enable row level security;
alter table public.plans                enable row level security;
alter table public.meals                enable row level security;
alter table public.exercises            enable row level security;
alter table public.treatments           enable row level security;
alter table public.reminders            enable row level security;
alter table public.progress_logs        enable row level security;
alter table public.professional_recipes enable row level security;
alter table public.tips                 enable row level security;
alter table public.daily_logs           enable row level security;
alter table public.messages             enable row level security;

-- CLINICS
create policy clinics_select on public.clinics for select using (owner_id = auth.uid() or id = public.my_clinic_id());
create policy clinics_insert on public.clinics for insert with check (owner_id = auth.uid());
create policy clinics_update on public.clinics for update using (owner_id = auth.uid());

-- PROFILES
create policy profiles_select on public.profiles for select using (id = auth.uid() or (public.my_role()='nutritionist' and clinic_id = public.my_clinic_id()));
create policy profiles_insert on public.profiles for insert with check (id = auth.uid());
create policy profiles_update on public.profiles for update using (id = auth.uid());

-- PATIENTS
create policy patients_select on public.patients for select using (profile_id = auth.uid() or (clinic_id = public.my_clinic_id() and public.my_role()='nutritionist'));
create policy patients_insert on public.patients for insert with check (clinic_id = public.my_clinic_id() and public.my_role()='nutritionist');
create policy patients_update on public.patients for update using (clinic_id = public.my_clinic_id() and public.my_role()='nutritionist');
create policy patients_delete on public.patients for delete using (clinic_id = public.my_clinic_id() and public.my_role()='nutritionist');

-- PLANS
create policy plans_select on public.plans for select using (patient_id = public.my_patient_id() or public.owns_patient(patient_id));
create policy plans_write  on public.plans for all using (public.owns_patient(patient_id)) with check (public.owns_patient(patient_id));

-- MEALS / EXERCISES / TREATMENTS (vía paciente del plan)
create policy meals_select on public.meals for select using (public.plan_patient(plan_id)=public.my_patient_id() or public.owns_patient(public.plan_patient(plan_id)));
create policy meals_write  on public.meals for all using (public.owns_patient(public.plan_patient(plan_id))) with check (public.owns_patient(public.plan_patient(plan_id)));
create policy ex_select on public.exercises for select using (public.plan_patient(plan_id)=public.my_patient_id() or public.owns_patient(public.plan_patient(plan_id)));
create policy ex_write  on public.exercises for all using (public.owns_patient(public.plan_patient(plan_id))) with check (public.owns_patient(public.plan_patient(plan_id)));
create policy tx_select on public.treatments for select using (public.plan_patient(plan_id)=public.my_patient_id() or public.owns_patient(public.plan_patient(plan_id)));
create policy tx_write  on public.treatments for all using (public.owns_patient(public.plan_patient(plan_id))) with check (public.owns_patient(public.plan_patient(plan_id)));

-- REMINDERS
create policy rem_select on public.reminders for select using (patient_id=public.my_patient_id() or public.owns_patient(patient_id));
create policy rem_patient_update on public.reminders for update using (patient_id=public.my_patient_id());
create policy rem_nutri_write on public.reminders for all using (public.owns_patient(patient_id)) with check (public.owns_patient(patient_id));

-- PROGRESS
create policy prog_select on public.progress_logs for select using (patient_id=public.my_patient_id() or public.owns_patient(patient_id));
create policy prog_patient_write on public.progress_logs for all using (patient_id=public.my_patient_id()) with check (patient_id=public.my_patient_id());

-- DAILY_LOGS: el cliente crea/edita los suyos; la nutricionista los lee
create policy dl_select on public.daily_logs for select using (patient_id=public.my_patient_id() or public.owns_patient(patient_id));
create policy dl_patient_write on public.daily_logs for all using (patient_id=public.my_patient_id()) with check (patient_id=public.my_patient_id());

-- PROFESSIONAL_RECIPES: nutricionista CRUD su clínica; cliente LEE las de su clínica
create policy rec_nutri_write on public.professional_recipes for all using (clinic_id=public.my_clinic_id() and public.my_role()='nutritionist') with check (clinic_id=public.my_clinic_id() and public.my_role()='nutritionist');
create policy rec_patient_read on public.professional_recipes for select using (clinic_id=public.my_clinic_id());

-- TIPS: igual que recetario
create policy tips_nutri_write on public.tips for all using (clinic_id=public.my_clinic_id() and public.my_role()='nutritionist') with check (clinic_id=public.my_clinic_id() and public.my_role()='nutritionist');
create policy tips_patient_read on public.tips for select using (clinic_id=public.my_clinic_id());

-- MESSAGES: el cliente sus mensajes; la nutricionista los de sus clientes
create policy msg_select on public.messages for select using (patient_id=public.my_patient_id() or public.owns_patient(patient_id));
create policy msg_insert on public.messages for insert with check (
  (sender_id = auth.uid()) and (
     (sender_role='patient' and patient_id=public.my_patient_id())
     or (sender_role='nutritionist' and public.owns_patient(patient_id))
  )
);
create policy msg_update on public.messages for update using (patient_id=public.my_patient_id() or public.owns_patient(patient_id)); -- marcar leído

-- ---------- (OPCIONAL) crear profile automáticamente al registrarse ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, lang)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), 'es')
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- FIN. Tras ejecutar: prueba con 2 usuarios de clínicas distintas que
-- NO se ven datos entre sí (pacientes, planes, recetario, mensajes).
-- =====================================================================
