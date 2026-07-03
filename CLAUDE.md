# CLAUDE.md — PIA Nutrición (producto real)

> Lo lee Claude Code al abrir el proyecto. Es el contexto maestro. **Empieza leyendo `docs/VISION.md`**, que manda sobre todo lo demás.

## Qué estamos construyendo

App de **marca blanca** que el **nutricionista** entrega a sus clientes y por la que **cobra un seguimiento**. Dos lados:

- **Nutricionista (panel web):** crea fichas de clientes, su recetario, sus consejos y sus dietas; asigna plan a cada cliente; habla por chat con ellos. Es la **autoridad clínica**.
- **Cliente (app/PWA):** sigue su plan, usa una **IA (ALMA)** para el día a día y habla por chat directo con su nutricionista.

La IA del cliente **siempre trabaja a partir de la biblioteca del profesional + la ficha del cliente**. No inventa. (Ver reglas abajo.)

## Primer objetivo real (NO es un mockup)

MVP funcional para la **primera clienta: Rebeca** (nutricionista). Ella crea su cuenta, da de alta a sus pacientes reales, les asigna dieta y consejos, y habla con ellos por chat. Sus pacientes usan la app con recordatorios. Validamos con datos reales.

## Las dos partes de la app

### A) Panel del nutricionista (web)
- **Ficha de cada cliente:** datos, objetivo, kcal, peso, **intolerancias/alergias**, notas privadas, progreso.
- **Biblioteca (fuente de la IA):** **recetario** (recetas con ingredientes, pasos, macros, etiquetas), **consejos**, **dietas/plantillas**.
- **Asignar plan:** dieta + ejercicio (suave) + tratamiento + consejos por cliente.
- **Chat directo** con cada cliente (humano).
- **Seguimiento:** adherencia y progreso.

### B) App del cliente (PWA móvil)
- **Mi plan** (dieta/ejercicio/tratamiento) asignado, filtrado por intolerancias.
- **Asistente IA (ALMA)** que con ficha + biblioteca ofrece: **subir lista de la compra/ticket → recetas** (del recetario del profesional), **ejercicio suave** sugerido, **consejos diarios**, **recordatorios**.
- **Chat directo con su nutricionista** (humano, distinto de la IA).
- **Perfil** y **Progreso**.

## Reglas de la IA (OBLIGATORIAS)

1. La IA **no inventa** pautas. Compone a partir de (a) la **biblioteca del profesional** y (b) la **ficha del cliente** (intolerancias, objetivo, kcal).
2. **Recetas:** del **recetario del nutricionista** o ciñéndose a sus reglas; **siempre** respetan intolerancias.
3. **Ejercicio:** solo **actividad suave y segura** (pasear, pilates sencillo, movilidad). Nada intenso. El profesional puede ajustar/aprobar.
4. La **autoridad clínica es el nutricionista**. La IA no diagnostica; ante dudas médicas serias, deriva al chat con el profesional.

Cuando llamemos a la API de Claude, el *system prompt* incluirá: la ficha del cliente, las recetas/consejos del profesional aplicables y estas 4 reglas. La clave `ANTHROPIC_API_KEY` va **solo en el servidor** (Netlify Functions), nunca en el frontend.

## Alcance por fases

**Fase 1 — MVP para Rebeca (foco AHORA):**
- Auth con roles `nutritionist` / `patient`.
- Panel: ficha de cliente, alta de pacientes, asignar **dieta** + consejos, **chat directo**.
- App cliente: **Mi plan**, **Recordatorios** (skill `piaitic-recordatorios`), **Chat con el nutricionista**, **Perfil**, **Progreso**.
- Sin IA todavía, pero con el **modelo de datos listo** para enchufarla (biblioteca y mensajes ya existen).

**Fase 2 — la capa de IA (el diferenciador, tras validar):**
- Biblioteca completa de **recetas y consejos** del profesional.
- **ALMA**: subir lista de compra/ticket → recetas (Claude visión + recetario), consejos diarios, **ejercicio suave** sugerido.
- **Tienda de suplementos** + **Stripe**.
- **Push reales** (web-push / nativa).

No construyas Fase 2 hasta validar Fase 1 con Rebeca. Pero **respeta el modelo de datos de Fase 2 desde el día 1**.

## Stack (decidido)

- **Frontend:** Vite + React + TypeScript. `react-router-dom`. PWA con `vite-plugin-pwa`.
- **Estilos:** CSS plano con los tokens de abajo (sin Tailwind). Reutiliza el look de `reference/ux-demo.html`.
- **Backend:** **Supabase** (Postgres + Auth + Storage + RLS + Realtime para el chat). `@supabase/supabase-js`.
- **IA (Fase 2):** API de Claude vía **Netlify Functions** (clave solo en servidor).
- **Pagos (Fase 2):** Stripe. **Despliegue:** Netlify. **Idiomas:** ES/EN desde el principio.

## Sistema de diseño (tokens)
Objetivo visual exacto en `reference/ux-demo.html`.
```css
--tl:#4A8B3B; --tld:#356A29; --tlx:#DCEFD4; --gd:#B8922E;
--ink:#100E0B; --sft:#5A5149; --mut:#857870;
--pbg:#ECE5DD; --white:#FFFFFF; --bdr:#D4C8B8;
--e-diet:#DCEFD4; --e-ex:#E0EBF5; --e-tx:#EBE4F5;
```
Playfair Display (titulares) + DM Sans (texto). iOS-safe (`100dvh`, safe-areas). Bottom nav máx. 5 pestañas.

## Modelo de datos
Resumen en `docs/modelo-datos.md`. SQL en `supabase/migrations/0001_init.sql`. Incluye: `clinics`, `profiles`, `patients`, `plans`, `meals`, `exercises`, `treatments`, `reminders`, `progress_logs`, **`professional_recipes`**, **`tips`**, **`messages`** (chat directo).

## Convenciones y disciplina
- Idioma de trabajo: **español** (código en inglés, UI bilingüe ES/EN).
- **RLS en TODAS las tablas.** Un cliente solo ve lo suyo; el nutricionista solo ve los suyos. **Pruébalo con 2 usuarios.**
- Nunca expongas claves de servicio ni `ANTHROPIC_API_KEY` en el frontend.
- Cierre real, sin deuda silenciosa (causa raíz → fix → verificación). Sin `try/catch` vacíos ni TODOs sin dueño.
- Recordatorios/avisos → skill `piaitic-recordatorios` (`.claude/skills/`).
- Marca pendientes con `// FASE 2:`.

## Definición de "hecho" (cada feature)
1. Funciona con datos reales en Supabase. 2. RLS probada con 2 usuarios. 3. Responsive/iOS-safe en móvil. 4. Bilingüe ES/EN. 5. Sin errores en consola; estados de carga y error visibles.

## Qué NO hacer
- No empieces por IA ni pagos (Fase 2). - No metas Tailwind ni UI kits pesados. - No subas claves al repo. - No des la RLS por buena sin probarla. - La IA **nunca** propone ejercicio intenso ni se salta las intolerancias.
