# PRD — PIA Nutrición (MVP)

> Manda `docs/VISION.md`. Esto detalla el alcance.

## Objetivo
Validar con la primera clienta real (Rebeca, nutricionista): que cree fichas, asigne dietas y consejos, hable con sus pacientes por chat, y que esos pacientes usen la app a diario con recordatorios.

## Roles
- **Nutricionista** (`nutritionist`): dueño de una clínica. Crea fichas, recetario, consejos y dietas. Asigna planes. Chatea con sus clientes. Ve solo a los suyos.
- **Cliente/Paciente** (`patient`): usa la app móvil. Ve solo sus datos. Chatea con su nutricionista. Usa la IA (Fase 2).

---

## LADO NUTRICIONISTA — Panel web

1. **Clientes:** lista de sus clientes con estado/adherencia.
2. **Ficha de cliente:** datos, objetivo, kcal, peso, **intolerancias/alergias**, notas privadas, progreso, historial.
3. **Alta de cliente:** nombre, email (se le invita), objetivo, kcal, peso, actividad, intolerancias.
4. **Biblioteca del profesional** (fuente de la IA):
   - **Recetario:** recetas con ingredientes, pasos, kcal/macros, etiquetas de intolerancia.
   - **Consejos:** pautas reutilizables.
   - **Dietas/plantillas.**
5. **Editor de plan por cliente:** dieta (comidas con hora, kcal, macros, etiquetas) + ejercicio **suave** + tratamiento + consejos.
6. **Chat directo** con cada cliente.
7. **Diario de adherencia del cliente:** ve los check-ins diarios (qué cumple/falla, ánimo, racha, notas) para ajustar el plan. Es su herramienta principal de seguimiento.
8. **Seguimiento global:** adherencia y progreso. (Métricas/facturación → Fase 2.)

## LADO CLIENTE — App PWA (móvil)

1. **Inicio:** su día (dieta/ejercicio/tratamiento), avisos, próxima comida, accesos.
2. **Mi plan** (Dieta / Ejercicio / Tratamiento) asignado, filtrado por intolerancias.
3. **Recordatorios:** avisos por categoría con hora e interruptor (skill `piaitic-recordatorios`).
4. **Chat:** dos canales claros →
   - **Mi nutricionista** (chat directo humano). ← Fase 1
   - **ALMA** (asistente IA). ← Fase 2
5. **Check-in diario (matutino):** checklist de lo que cumplió ayer (comidas, ejercicio, tratamiento, agua) + ánimo + nota opcional. Calcula adherencia, muestra racha y motiva. Genera registro para el nutricionista. (Fase 1, sin IA.)
6. **Perfil:** objetivo, intolerancias, idioma.
7. **Progreso:** peso y adherencia.

### Servicios de la IA del cliente (ALMA) — Fase 2
- **Subir lista de la compra / foto del ticket → recetas** del recetario del profesional, con lo que tiene, respetando intolerancias y objetivo.
- **Ejercicio suave** sugerido (pasear, pilates sencillo, movilidad). Nunca intenso.
- **Consejos diarios** de la biblioteca del profesional.

---

## Reglas de la IA (obligatorias)
1. No inventa: compone desde biblioteca del profesional + ficha. 2. Recetas del recetario y respetando intolerancias. 3. Ejercicio solo suave/seguro. 4. La autoridad es el nutricionista; deriva dudas serias al chat.

## Alcance por fases
- **Fase 1 (MVP Rebeca):** ficha + alta de cliente, asignar dieta + consejos, **chat directo**; app cliente con plan, recordatorios, chat con nutri, perfil, progreso. Modelo de datos completo (incluye biblioteca y mensajes) aunque la IA llegue después.
- **Fase 2 (capa IA):** recetario/consejos en uso por ALMA, lista de compra→recetas, ejercicio suave sugerido, consejos diarios; tienda + Stripe; push reales.

## Criterios de aceptación del MVP
- Rebeca crea su clínica, su recetario/consejos básicos y ≥3 clientes reales.
- Asigna dieta + consejos a cada uno.
- Cliente y nutricionista **chatean** por la app.
- Los clientes ven su plan, hacen el **check-in matutino** y activan recordatorios.
- Rebeca **ve el diario de adherencia** de cada cliente.
- Un cliente **no puede** ver datos de otro (RLS probada).
- PWA en iPhone y Android, sin errores de consola.

## Fuera de alcance (Fase 2)
ALMA (IA), lista de compra/ticket → recetas, ejercicio suave sugerido por IA, consejos diarios automáticos, tienda + Stripe, push reales, métricas/facturación, multi-clínica avanzada.
