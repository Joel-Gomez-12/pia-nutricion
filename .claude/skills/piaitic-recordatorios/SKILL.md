---
name: piaitic-recordatorios
description: Añade un sistema de recordatorios y avisos diarios a cualquier app móvil del ecosistema PIAITIC / PIA Dreams — recordar comidas, tomas de medicación/suplementos ("pastillas"), ejercicio, hidratación, pausas o cualquier hábito que haya que hacer varias veces al día. Incluye pantalla de gestión de avisos agrupados por franja con interruptores, una notificación push tipo iOS tocable que navega a la pantalla relevante, y el comportamiento de demo para enseñarlo en vivo. Úsala SIEMPRE que Pablo pida "poner recordatorios/avisos/notificaciones", "que la app le avise", "recordar la pastilla / la comida / el ejercicio / beber agua", "notificación push", "que no se olvide de…", o cuando una app del ecosistema necesite que el usuario haga cosas a su hora (PIA Nutrición, Contigo Senior, 5 Seconds Balance, apps de gimnasios, gestión de medicación, hábitos). Combínala con la skill piaitic-app-mockup: este es un componente que se enchufa dentro de un mockup ya construido. NO usar para landings ni dashboards de escritorio.
---

# PIAITIC · Recordatorios y avisos

Componente reutilizable para que una app **recuerde al usuario hacer cosas a lo largo del día**. Es el patrón que dispara la adherencia: un plan sin avisos se olvida; con avisos se cumple. Sirve igual para comidas, medicación, ejercicio, hidratación, pausas o cualquier hábito repetido.

Este componente **no se reinventa cada vez**: se copia, se le cambian las *categorías* (con su color e icono) y los textos, y queda integrado.

## Cuándo aplicarla

**Sí** — cualquier app del ecosistema donde el usuario tiene que hacer algo varias veces al día:
- PIA Nutrición → comidas (×5), ejercicio, tratamiento/suplementos, agua
- Contigo Senior → medicación, comidas, citas médicas, llamar a un familiar
- 5 Seconds Balance → pausas, respiración, microhábitos
- Apps de gimnasios → entrenamiento, suplementación, hidratación
- Gestión de medicación / adherencia farmacológica
- Cualquier app de hábitos o rutinas

**No** — landings, dashboards de escritorio, CRMs. Los recordatorios viven en el **móvil del usuario final**, no en la vista de gestión.

## Anatomía (3 piezas)

Un sistema de recordatorios completo son **siempre estas tres piezas**. No entregues solo una.

1. **Entradas** — cómo llega el usuario a sus avisos:
   - **Campana** `🔔` en la cabecera del Inicio.
   - **Banner** en el Inicio ("Avisos activados · Próximo: …") clicable.
   - **Fila** en Ajustes/Perfil ("Recordatorios y avisos").
   Las tres apuntan a `openReminders()`.

2. **Pantalla de gestión** (`s-recordatorios`):
   - Intro breve que vende el beneficio ("Tu plan, sin pensar").
   - Botón **"Probar un aviso ahora"**.
   - Avisos **agrupados por franja/categoría**, cada uno con icono, nombre, detalle, **hora** y un **interruptor** (on/off).
   - Pie con la promesa real: "llega como notificación aunque la app esté cerrada".

3. **Notificación push tipo iOS** (`#push`):
   - Overlay que baja desde arriba: icono de la app/clínica, cabecera ("APP · ENTIDAD · ahora"), título por categoría ("🍽 Es la hora de comer") y el detalle concreto ("Bowl de quinoa…").
   - **Tocable**: navega a la pantalla relevante (`go(...)` + sub-pestaña).
   - Vibración suave (`navigator.vibrate`) y auto-cierre (~4,5 s).

## Modelo de datos (un aviso)

Cada recordatorio es un objeto parametrizable. Cambiar de app = cambiar este array.

```js
{
  g:'comidas',           // categoría/franja (agrupa y elige título de push)
  ic:'🥗',               // icono del aviso
  c:'e-diet',            // clase de color de fondo del icono (acento por categoría)
  n:{es:'Comida',en:'Lunch'},                 // nombre (bilingüe)
  time:'14:00',          // hora mostrada (o 'cada 2h')
  on:true,               // activado por defecto
  goto:'plan',           // pantalla destino al tocar el push
  sub:'dieta',           // sub-pestaña destino (o null)
  body:{es:'Bowl de quinoa…',en:'Quinoa bowl…'} // detalle concreto (bilingüe)
}
```

## Reglas de UX (no negociables)

- **Agrupa por momento del día o por tipo**, nunca una lista plana larga.
- **Horas reales y creíbles** (08:00, 14:00, 22:00…). El agua puede ser "cada 2h".
- **El push tiene dos niveles de texto**: título genérico por categoría + detalle concreto. "🍽 Es la hora de comer" · "Bowl de quinoa, pollo y aguacate". Sin el detalle, el aviso no convence.
- **El push siempre es tocable** y lleva a la pantalla que resuelve el aviso (la comida, la toma, la rutina).
- **Demo en vivo**: al entrar por primera vez en la pantalla, dispara un aviso de muestra solo (con un retardo de ~1,2 s). Al **activar** un interruptor, dispara también el aviso de esa categoría. Y deja el botón "Probar un aviso ahora". Esto es lo que hace que en una demo de ventas el cliente "vea" el valor al instante.
- **Bilingüe ES/EN** como todo el ecosistema (`data-i18n`, objetos `{es,en}`, función `t()`/`L()`).
- **Acento por categoría**: reutiliza las clases de color del mockup (`e-diet` verde, `e-ex` azul, `e-tx` morado…) para que cada tipo de aviso se distinga de un vistazo.

## Adaptación por app

Solo cambian las **categorías** (con color/icono) y los textos. La mecánica es idéntica.

| App | Categorías de aviso (ejemplos) |
|---|---|
| PIA Nutrición | Comidas · Ejercicio · Tratamiento/Suplementos · Hidratación |
| Contigo Senior | Medicación · Comidas · Citas médicas · Llamar a familiar |
| 5 Seconds Balance | Pausas · Respiración · Microhábito del día |
| Gimnasios | Entrenamiento · Suplementación · Hidratación |
| Medicación / adherencia | Cada fármaco con su pauta y franja horaria |

Título del push por categoría (sirve de plantilla): comidas → "🍽 Es la hora de comer"; medicación/tratamiento → "💊 Tu toma de ahora"; ejercicio → "🏃 Toca moverse"; agua → "💧 Bebe agua"; pausa → "🌿 Para un momento".

## Producción (qué decir y qué montar de verdad)

- **En el mockup/demo la notificación es simulada dentro de la app** (overlay HTML). Es lo más fiable para enseñar y se ve idéntica a una push real.
- **En producción**:
  - **App nativa de marca blanca** → notificaciones push completas (APNs / FCM), llegan con la app cerrada. Es el camino premium.
  - **PWA** → en Android funcionan; en **iPhone las push tienen límites** (requieren PWA instalada en pantalla de inicio y iOS reciente). Encaja con la estrategia del ecosistema: **PWA primero, nativa como upsell**.
  - Para avisos que no dependen del servidor, valen **notificaciones locales** programadas por hora.
  - Gestiona **permisos**, **zona horaria/hora local** del usuario y un modo **"no molestar"**.
  - Marca los puntos de integración con `<!-- BACKEND -->` (programación de avisos, registro de tomas, push real).

## Código

El código completo, comentado y listo para pegar está en:
- `references/codigo.md` → bloques CSS + HTML + JS parametrizados, con instrucciones de integración.
- `assets/recordatorios-standalone.html` → demo independiente y funcional del componente (ábrela para verlo y probar el push). Úsala como punto de partida o para enseñar el patrón aislado.

### Integración rápida (resumen)

1. Pega el **CSS** (`.rem*`, `.sw`, `.push*`) antes del `@media`.
2. Añade las **entradas**: campana, banner de Inicio y fila de Ajustes → `openReminders()`.
3. Inserta la **pantalla** `s-recordatorios` dentro del contenedor de pantallas y el **elemento** `#push` junto al toast (dentro del `.phone`, que es `position:relative`).
4. Pega el **JS**: array `reminders`, `renderReminders()`, `toggleRem()`, `openReminders()`, `demoPush()`, `pushNotif()`, `hidePush()`. Añade `renderReminders()` a `applyLang()`.
5. Añade las **claves i18n** (`rem.*`, `push.*`, `home.rem.*`, `prof.rem`) en ES y EN.
6. Cambia el array `reminders` por las categorías de la app concreta.

## Errores a evitar

- Entregar la pantalla de gestión **sin la notificación** (o al revés): se necesitan las tres piezas.
- Push **sin detalle concreto** ("Es la hora de comer" a secas) — no vende.
- Push **no tocable** o que no navega a la pantalla útil.
- Lista de avisos **plana** sin agrupar.
- Olvidar el **bilingüe** o el **auto-aviso de demo** al entrar.
- Prometer push nativas completas en iPhone vía PWA sin matizar el límite.
