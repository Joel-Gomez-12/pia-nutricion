# 🚀 EMPIEZA AQUÍ — Joel

Guía para poner en marcha **PIA Nutrición** (producto real) con **Claude Code**. La primera clienta es **Rebeca** (nutricionista): cargará sus dietas y sus pacientes para probarlo todo.

No hace falta que te sepas el producto: el archivo `CLAUDE.md` se lo explica a Claude Code. Tu trabajo es ir paso a paso y revisar lo que hace.

---

## 0) Lo que necesitas antes de empezar (cuentas)

- **Cuenta de Anthropic** con Claude Code: vale Claude **Pro** o **Max** (recomendado Max si vas a trabajar sesiones largas), o una cuenta de **Console (API)**. → https://claude.com
- **Supabase** (gratis para empezar): base de datos + login. → https://supabase.com
- **Netlify** (gratis): para publicar la web/app. → https://netlify.com
- **GitHub** (recomendado): para guardar el código.
- **Node.js 18 o superior** (solo si instalas Claude Code por npm; con el instalador nativo no hace falta). Compruébalo con `node --version`.

Pídele a Pablo: el **número de WhatsApp real** de contacto y el **logo/colores** de la clínica de Rebeca (para la marca blanca).

---

## 1) Instalar Claude Code

**Opción recomendada (instalador nativo, no necesita Node):**

- macOS / Linux / WSL:
  ```bash
  curl -fsSL https://claude.ai/install.sh | bash
  ```
- Windows (PowerShell):
  ```powershell
  irm https://claude.ai/install.ps1 | iex
  ```
- macOS con Homebrew:
  ```bash
  brew install --cask claude-code
  ```

**Opción npm** (si prefieres npm; requiere Node 18+). **Nunca uses `sudo`**:
```bash
npm install -g @anthropic-ai/claude-code
```

Comprueba que está:
```bash
claude --version
claude doctor   # diagnostica problemas de instalación/PATH
```

> En Windows, lo más estable es trabajar dentro de **WSL2**. Si el navegador no abre para el login (servidores remotos), puedes autenticarte con `export ANTHROPIC_API_KEY=sk-ant-...` antes de lanzar `claude`.

---

## 2) Crear el proyecto y abrir Claude Code

1. Crea una carpeta y mete **todo este paquete** dentro (este `00-EMPIEZA-AQUI.md`, el `CLAUDE.md`, las carpetas `docs/`, `supabase/`, `reference/` y `.claude/`):
   ```bash
   mkdir pia-nutricion && cd pia-nutricion
   # copia aquí el contenido del paquete
   git init
   ```
2. Lanza Claude Code dentro de la carpeta:
   ```bash
   claude
   ```
   La primera vez te pedirá iniciar sesión (se abre el navegador). Usa un buen modelo:
   ```bash
   claude --model claude-opus-4-8       # para planificar / tareas complejas
   # o
   claude --model claude-sonnet-4-6     # rápido para construir
   ```
3. Lo primero que debe hacer Claude Code es leer el contexto. Escríbele:
   > **Lee `docs/VISION.md` (manda sobre todo), luego `CLAUDE.md`, `docs/PRD.md` y `docs/modelo-datos.md`. Abre también `reference/ux-demo.html` para ver el objetivo visual. Después hazme un resumen del plan de la Fase 1 y dime qué necesitas de mí para empezar.**

---

## 3) Conectar Supabase a Claude Code (MCP)

Claude Code puede operar tu Supabase directamente (crear tablas, ejecutar SQL) si añades el conector MCP:
```bash
claude mcp add --transport http supabase https://mcp.supabase.com/mcp
```
Sigue las instrucciones de autenticación que te pida (login de Supabase). Si te lía, puedes saltarte esto y ejecutar el SQL a mano en el panel de Supabase (paso 5). Más info: documentación de Claude Code (`claude mcp --help`) y del MCP de Supabase.

---

## 4) Montar el esqueleto de la app

Pídele a Claude Code:
> **Crea el esqueleto de la app: Vite + React + TypeScript con `react-router-dom` y `vite-plugin-pwa`. Estilos en CSS plano con los design tokens de `CLAUDE.md` (sin Tailwind). Instala `@supabase/supabase-js`. Crea un `.env` a partir de `.env.example`. Estructura de carpetas limpia: `src/pages`, `src/components`, `src/lib` (cliente de Supabase + i18n). Deja una pantalla de prueba que confirme que arranca.**

Arranca en local cuando lo tenga:
```bash
npm install
npm run dev
```

---

## 5) Crear la base de datos (Supabase)

1. Crea un proyecto nuevo en Supabase. Copia la **Project URL** y la **anon key** (Settings → API) al `.env`.
2. Crea las tablas: lo más fácil es pedírselo a Claude Code con el MCP, o pegar el SQL a mano:
   - Panel de Supabase → **SQL Editor** → pega el contenido de `supabase/migrations/0001_init.sql` → **Run**.
3. Pídele a Claude Code:
   > **Aplica la migración `supabase/migrations/0001_init.sql`. Verifica que todas las tablas tienen RLS activada y prueba, con dos usuarios distintos, que un paciente no puede leer datos de otro. Si alguna política falla, corrígela y vuelve a probar.**

---

## 6) Login y roles

> **Implementa el login con Supabase Auth (email + enlace mágico o contraseña). Tras entrar, lee el `role` del perfil (`nutritionist` o `patient`) y enruta: nutricionista → panel de clínica; paciente → app del paciente. Crea el flujo de "primer acceso" que completa el perfil.**

---

## 7) App del cliente (PWA)

> **Construye la app del cliente replicando la UX de `reference/ux-demo.html` pero con datos reales de Supabase: pestañas Inicio, Mi plan (Dieta/Ejercicio/Tratamiento), Recordatorios, Chat y Perfil/Progreso. Bottom nav de 5 pestañas, iOS-safe, bilingüe ES/EN. El plan se lee del que le asignó su nutricionista.**

Para el chat (Fase 1 = chat directo con el nutricionista, humano):
> **Implementa el chat directo cliente ↔ nutricionista usando la tabla `messages` y Supabase Realtime (mensajes en vivo, marcar como leído). Dos canales en la UI: "Mi nutricionista" (este, Fase 1) y "ALMA" (asistente IA, déjalo preparado pero marcado `// FASE 2:`).**

Para los recordatorios:
> **Añade el sistema de Recordatorios usando la skill `piaitic-recordatorios` (`.claude/skills/`). En esta fase: notificaciones locales programadas + el aviso dentro de la app. Marca con `// FASE 2:` lo que necesite push del servidor.**

Para el check-in matutino:
> **Añade el Check-in diario: cada mañana el cliente repasa lo que cumplió AYER (comidas, ejercicio, tratamiento, agua), su ánimo y una nota opcional. Calcula adherencia, muestra su racha y guarda un registro en `daily_logs` (uno por día). En el panel, la nutricionista ve ese diario por cliente. Es Fase 1 y no usa IA.**

---

## 8) Panel de la nutricionista

> **Construye el panel de la nutricionista (web): (1) lista de sus clientes; (2) ficha de cliente (datos, objetivo, kcal, peso, intolerancias, notas privadas, progreso); (3) alta de cliente (crea el usuario invitado + su `patient`); (4) editor de plan de dieta (comidas con hora, nombre, kcal, macros y etiquetas de intolerancia), más ejercicio suave y tratamiento; (5) su biblioteca: recetario (`professional_recipes`) y consejos (`tips`); (6) chat directo con cada cliente. Todo restringido por RLS a los clientes de SU clínica.**

> Nota: el recetario y los consejos son la **fuente de la IA** de la Fase 2. Aunque la IA llegue después, deja que Rebeca ya pueda cargarlos.

---

## 9) Publicar en Netlify

> **Prepara el despliegue en Netlify: build de Vite, variables de entorno (URL y anon key de Supabase), y configura la PWA. Dame los pasos para conectarlo a Netlify.**

Luego, en Netlify: **Add new site → Import from Git** (o `netlify deploy` con la CLI). Mete las variables de entorno en el panel de Netlify (no en el repo).

---

## 10) Onboarding de Rebeca

Cuando el MVP esté en pie, sigue `docs/onboarding-rebeca.md` para darla de alta, cargar sus dietas e invitar a sus pacientes a probar.

---

## Consejos para trabajar con Claude Code

- **Una tarea a la vez.** Pídele cosas concretas y revisa antes de seguir.
- Si algo no funciona, dile: **"para, encuentra la causa raíz, arréglala y verifica"** (nada de parches).
- Haz que **pruebe la RLS con dos usuarios** siempre que toque permisos.
- Usa `git commit` a menudo (puedes pedirle a Claude Code que lo haga).
- Si te pierdes con un término técnico, pídele que te lo explique en simple. Para eso está.
- Cualquier duda de producto, está en `CLAUDE.md` y `docs/PRD.md`. Cualquier duda de Claude Code: `claude doctor` y la documentación oficial.
