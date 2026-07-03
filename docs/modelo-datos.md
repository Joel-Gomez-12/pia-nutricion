# Modelo de datos — PIA Nutrición

Supabase (Postgres). SQL en `supabase/migrations/0001_init.sql`. **RLS en todas las tablas.**

## Tablas

### clinics — la cuenta del nutricionista
`id`, `name`, `owner_id`→auth.users, `logo_url`, `primary_color`, `created_at`

### profiles — perfil de cualquier usuario (1:1 auth.users)
`id`→auth.users, `role` ('nutritionist'|'patient'), `full_name`, `lang`, `clinic_id`→clinics, `created_at`

### patients — ficha clínica del cliente
`id`, `profile_id` UNIQUE→profiles, `clinic_id`→clinics, `nutritionist_id`→auth.users, `goal`, `target_kcal`, `weight_kg`, `activity_level`, `intolerances` text[], `notes` (notas privadas del profesional), `created_at`

### plans — plan asignado a un cliente (uno por tipo)
`id`, `patient_id`→patients, `type` ('diet'|'exercise'|'treatment'), `active`, `created_by`, `created_at`

### meals — comidas del plan de dieta
`id`, `plan_id`→plans, `day_of_week`, `slot`, `name`, `kcal`, `protein_g`, `tags` text[], `time`, `sort`

### exercises — del plan de ejercicio (siempre SUAVE)
`id`, `plan_id`→plans, `name`, `detail`, `intensity` (default 'suave'), `sort`

### treatments — del plan de tratamiento/suplementos
`id`, `plan_id`→plans, `name`, `dose`, `schedule_group`, `time`, `sort`

### reminders — avisos del cliente
`id`, `patient_id`→patients, `category`, `label`, `body`, `time`, `enabled`, `goto`, `sub`, `sort`

### progress_logs — evolución
`id`, `patient_id`→patients, `date`, `weight_kg`, `adherence`, `note`

### professional_recipes — RECETARIO del nutricionista (fuente de la IA)
`id`, `clinic_id`→clinics, `name`, `ingredients` text[], `steps` text[], `kcal`, `protein_g`, `tags` text[] (intolerancias compatibles), `created_by`, `created_at`

### tips — CONSEJOS del nutricionista (fuente de la IA)
`id`, `clinic_id`→clinics, `title`, `body`, `category`, `tags` text[], `created_by`, `created_at`

### daily_logs — CHECK-IN DIARIO (registro de adherencia)
`id`, `patient_id`→patients, `date` (único por paciente/día), `adherence` int (% cumplido), `mood` int (1–4), `note` (mensaje opcional al profesional), `details` jsonb (detalle por categoría: comidas, ejercicio, tratamiento, agua), `created_at`
> El cliente lo crea cada mañana sobre el día anterior. El nutricionista lo lee → es su herramienta de seguimiento.

### messages — CHAT DIRECTO cliente ↔ nutricionista
`id`, `patient_id`→patients, `sender_role` ('patient'|'nutritionist'), `sender_id`→auth.users, `content`, `created_at`, `read_at`
> Usar Supabase **Realtime** sobre esta tabla para el chat en vivo.

## Reglas de acceso (RLS, resumen)
- **profiles/patients:** el cliente ve lo suyo; el nutricionista, los de su clínica.
- **plans/meals/exercises/treatments/reminders/progress_logs:** cliente lee lo suyo; nutricionista CRUD de sus clientes.
- **professional_recipes/tips:** el nutricionista CRUD de su clínica; el cliente puede **leer** las de su clínica (la app y la IA las muestran).
- **daily_logs:** el cliente crea/edita los suyos; el nutricionista los **lee** (sus clientes).
- **messages:** el cliente ve/escribe los suyos; el nutricionista ve/escribe los de sus clientes.

## Cómo usa esto la IA (Fase 2)
La Netlify Function que llama a Claude recibe: la **ficha** del cliente (intolerancias, objetivo, kcal), las **recetas/consejos** aplicables de su clínica, y las 4 reglas de la IA. Con eso genera recetas a partir de la lista de la compra y consejos/ejercicio suave. La IA nunca lee datos de otra clínica.

## Fase 2 (crear cuando toque)
`pantry_items` (despensa del cliente, desde el ticket), `generated_recipes` (cacheadas, referencian `professional_recipes`), `store_products` + `orders` (tienda + Stripe). Imágenes de tickets → Supabase **Storage** (bucket privado por cliente).
