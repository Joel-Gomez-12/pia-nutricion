# VISIÓN DEL PRODUCTO — PIA Nutrición

> Lee esto antes que nada. Define **qué es la app y para quién**. Si una decisión técnica contradice esto, gana esto.

## En una frase
Una app de **marca blanca** que el **nutricionista** entrega a sus clientes y por la que **cobra un seguimiento**. El nutricionista pone el conocimiento (dietas, recetas, consejos); el cliente recibe acompañamiento diario, con una **IA que trabaja siempre a partir de lo que el profesional ha definido** y de la ficha del cliente.

## Quién es quién
- **Nutricionista (profesional):** dueño de la cuenta. Crea las fichas de sus clientes, sus dietas, su recetario y sus consejos. Habla con cada cliente por chat. Es la **autoridad clínica**.
- **Cliente (paciente):** recibe la app de su nutricionista. Sigue su plan, usa la IA para el día a día y habla con su nutricionista. **Paga el seguimiento** al profesional.

---

## LADO NUTRICIONISTA (panel web)

Es su centro de trabajo. Aquí está **la fuente de la verdad** de la que bebe la IA del cliente.

1. **Ficha de cada cliente**
   - Datos personales y de contacto.
   - Objetivo (perder grasa, ganar masa, salud…), calorías objetivo, peso.
   - **Intolerancias y alergias** (lactosa, gluten, frutos secos…). ← Clave: filtran todo.
   - Notas privadas del profesional, historial y evolución (peso, adherencia).

2. **Biblioteca del profesional** (de aquí saca la IA todo)
   - **Recetario:** sus recetas, con ingredientes, pasos, calorías/macros y etiquetas de intolerancia.
   - **Consejos:** sus pautas y recomendaciones (hidratación, hábitos, etc.).
   - **Dietas/plantillas:** planes base reutilizables.

3. **Asignar a cada cliente**
   - Su **dieta** (comidas con hora, kcal, macros, etiquetas).
   - Su **ejercicio** (suave: pasear, pilates sencillo, movilidad).
   - Su **tratamiento/suplementos** (opcional).
   - Consejos relevantes.

4. **Chat directo con cada cliente** (humano, no IA).

5. **Seguimiento:** el **diario de adherencia** de cada cliente (qué cumple y qué falla cada día, su ánimo, su racha) + progreso. Es su herramienta para ajustar el plan con datos reales, no de oído.

6. **Reglas de la IA:** qué puede sugerir la IA al cliente y con qué límites (sobre todo en ejercicio).

---

## LADO CLIENTE (app móvil / PWA)

Lo que el cliente lleva en el bolsillo cada día.

1. **Mi plan** — su dieta, ejercicio y tratamiento, **asignados por su nutricionista**, filtrados por sus intolerancias.

2. **Asistente IA (ALMA)** — usa **la ficha del cliente + la biblioteca del profesional** para darle servicios:
   - **Subir la lista de la compra / foto del ticket → recetas:** con lo que tiene en casa, **del recetario de su nutricionista**, respetando sus intolerancias y su objetivo.
   - **Ejercicio suave sugerido:** SOLO actividad ligera y segura (pasear, pilates sencillo, estiramientos). Nunca rutinas intensas.
   - **Consejos diarios** sacados de la biblioteca del profesional.
   - **Recordatorios** (comidas, ejercicio, tratamiento, agua).

3. **Chat directo con su nutricionista** (humano) — además del asistente IA. Son dos cosas distintas: la IA resuelve el día a día; el chat es con su profesional de verdad.

4. **Check-in diario (matutino):** cada mañana repasa en 20 segundos lo que cumplió **ayer** (comidas, ejercicio, tratamiento, agua) y cómo se sintió. Le motiva (ve su racha) y **deja registro** para su nutricionista.
5. **Perfil** (objetivo, intolerancias) y **Progreso** (peso, adherencia).

---

## Cómo trabaja la IA (reglas que protegen al negocio)

Estas reglas son **obligatorias**. La IA acompaña; no es la profesional.

1. **La IA NO inventa pautas.** Compone siempre a partir de: (a) la **biblioteca del profesional** (recetas, consejos, dieta) y (b) la **ficha del cliente** (intolerancias, objetivo, calorías).
2. **Recetas:** salen del **recetario del nutricionista** o se ciñen a sus reglas. **Siempre** respetan las intolerancias de la ficha.
3. **Ejercicio:** la IA solo propone **actividad suave y segura** (pasear, pilates sencillo, movilidad). Nada de alta intensidad. El profesional puede ajustar o aprobar.
4. **La autoridad clínica es el nutricionista.** La IA no diagnostica ni contradice al profesional. Ante una duda médica seria, deriva al chat con el nutricionista.

> Esto es lo que permite vender la app a profesionales sin riesgo: la IA recomienda **a través** del nutricionista, no por su cuenta.

---

## El modelo de negocio (recordatorio)
El nutricionista paga por la app conectada y cobra a su cliente el seguimiento (plan premium). Margen recurrente + venta de suplementos desde la app. La app es el motivo por el que el cliente paga cada mes y no abandona.
