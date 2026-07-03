-- Permite que el paciente actualice su propia fila en patients
-- Necesario para editar intolerances desde el perfil de la app.
-- Ejecutar en el SQL Editor de Supabase: https://supabase.com/dashboard/project/fsotgwwfgiemdlhiuyjj/sql/new

create policy patients_patient_update
  on public.patients
  for update
  using  (profile_id = auth.uid())
  with check (profile_id = auth.uid());
