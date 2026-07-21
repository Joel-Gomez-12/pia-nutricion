-- =====================================================================
-- PIA Nutrición · Migración 0006
-- Añade campo `advice` a professional_recipes para el consejo
-- asociado que la nutricionista escribe dentro de cada receta.
-- =====================================================================

alter table public.professional_recipes
  add column if not exists advice text;

-- =====================================================================
-- FIN. Ejecutar en SQL Editor de Supabase (proyecto fsotgwwfgiemdlhiuyjj).
-- =====================================================================
