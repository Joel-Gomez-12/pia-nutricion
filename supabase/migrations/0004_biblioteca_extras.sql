-- =====================================================================
-- PIA Nutrición · Migración 0004
-- 1. Campos extra en professional_recipes (description, prep_time, difficulty)
-- 2. Nueva tabla plan_templates (plantillas reutilizables de plan)
-- =====================================================================

-- 1. Campos extra en professional_recipes
alter table public.professional_recipes
  add column if not exists description text,
  add column if not exists prep_time   int,    -- minutos
  add column if not exists difficulty  text;   -- 'Muy fácil' | 'Fácil' | 'Moderado' | 'Difícil'

-- 2. Plantillas de plan
create table if not exists public.plan_templates (
  id             uuid primary key default gen_random_uuid(),
  clinic_id      uuid references public.clinics(id) on delete cascade not null,
  name           text not null,
  description    text,
  target_kcal    int,
  meals_per_day  int,
  duration_weeks int,
  tags           text[]  default '{}',
  created_by     uuid references public.profiles(id),
  created_at     timestamptz default now() not null
);

alter table public.plan_templates enable row level security;

create policy plan_templates_rls on public.plan_templates
  for all
  using  (clinic_id = my_clinic_id())
  with check (clinic_id = my_clinic_id());

-- =====================================================================
-- FIN. Ejecutar en SQL Editor de Supabase (proyecto fsotgwwfgiemdlhiuyjj).
-- =====================================================================
