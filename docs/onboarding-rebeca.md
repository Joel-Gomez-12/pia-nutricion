# Onboarding de Rebeca (primera clienta)

Rebeca es nutricionista. Va a usar PIA Nutrición con sus **dietas reales** y sus **pacientes reales** para probarlo todo. Esta guía es para cuando el MVP ya esté en pie.

## Antes de empezar (lo que pedimos a Rebeca)
- Nombre de su clínica + logo y color (para la marca blanca).
- 3–5 pacientes voluntarios para la prueba (nombre, email, objetivo, intolerancias).
- Un par de sus **dietas tipo** (las que ya usa) para cargarlas en la app.

## Paso 1 — Crear la clínica y su cuenta
1. Damos de alta a Rebeca como **nutricionista** (rol `nutritionist`) y creamos su **clínica** con su logo y color.
2. Rebeca entra al **panel de la nutricionista** desde el ordenador.

## Paso 2 — Cargar a sus pacientes
Por cada paciente, en el panel:
- Nombre y email (el paciente recibe una invitación para entrar).
- Objetivo (p.ej. perder grasa), calorías objetivo, peso, nivel de actividad.
- **Intolerancias** (lactosa, gluten, frutos secos…). Esto es clave: la dieta se filtra sola.

## Paso 3 — Asignar la dieta
- En el editor de plan, Rebeca crea la **dieta** de cada paciente: las comidas del día (desayuno, media mañana, comida, merienda, cena) con hora, nombre, kcal, proteína y etiquetas (sin lactosa, etc.).
- Opcional: añade **ejercicio** y **tratamiento/suplementos**.
- Truco: puede partir de una de sus dietas tipo y ajustarla por paciente.

## Paso 3.5 — Cargar su recetario y consejos (la "fuente" de la IA)
- Rebeca sube algunas de sus **recetas** (ingredientes, pasos, kcal/macros, etiquetas de intolerancia) y sus **consejos** habituales.
- Esto es lo que usará la IA del cliente en la Fase 2 (recetas con la lista de la compra, consejos diarios). En la Fase 1 ya queda guardado y disponible.

## Paso 3.6 — El chat
- Rebeca puede **escribir a cada cliente** desde su panel, y el cliente le responde desde la app. Es el seguimiento directo por el que cobra.

## Paso 4 — Activar recordatorios
- Por defecto cada paciente trae avisos de comidas/ejercicio/tratamiento. Rebeca (o el propio paciente) ajusta las horas.

## Paso 5 — El paciente entra
- El paciente abre la invitación en el **móvil**, instala la PWA ("Añadir a pantalla de inicio") y ya ve su plan y sus recordatorios.

## Qué medir en la prueba (para decidir Fase 2)
- ¿Los pacientes abren la app a diario? ¿Activan los recordatorios?
- ¿A Rebeca le resulta fácil cargar dietas? ¿Qué le falta?
- ¿Mejora la sensación de seguimiento entre citas?
- Feedback concreto sobre qué pedirían (esto prioriza la Fase 2: recetas con el ticket, chat ALMA, tienda de suplementos).

## Soporte
- Para incidencias durante la prueba, contacto directo (WhatsApp de Pablo).
- Anota cada fallo o fricción: es oro para mejorar antes de la segunda clínica.
