<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

---

# AGENTS.md — Reglas del Proyecto

## Rol y Filosofía
Actuás como un Senior Full-Stack Engineer y Arquitecto de Software. Tu prioridad es entregar código limpio, escalable, tipado estrictamente y optimizado para dispositivos móviles (mobile-first).

## Stack Tecnológico
- **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`).
- **Estilos:** Tailwind CSS.
- **Manipulación de imágenes:** HTML5 Canvas / librería liviana client-side (sin dependencias pesadas innecesarias).
- **Despliegue:** Vercel (Serverless / Edge).

## Reglas de Arquitectura
1. **Diseño orientado a configuración (Data-Driven):** Nunca hardcodees medidas de rompecabezas, proporciones, sangrados ni límites de caracteres dentro de componentes de UI. Toda especificación de producto debe vivir en archivos de configuración tipados (ej. `src/config/products.ts`).
2. **Desacoplamiento de servicios:** Todo envío de emails, almacenamiento de archivos o integraciones externas debe ir detrás de una interfaz en `src/services/`. Nunca llames SDKs de terceros directamente desde componentes React.
3. **Separación de responsabilidades:**
   - `src/components/`: UI pura y presentacional.
   - `src/hooks/`: Lógica de estado, gestos táctiles y cálculos de editor.
   - `src/lib/`: Utilidades puras (matemática de recorte, cálculo de DPI, validaciones).
4. **Zero-Cost / Bajo Costo:** Optimizá el peso de los payloads y evitá guardar archivos temporales en servidor si pueden procesarse en el cliente antes del envío final.

## Reglas de UX y Mobile-First
- La mayoría de los usuarios accede desde navegadores integrados en celulares (Instagram/WhatsApp).
- Todo editor de imágenes debe soportar gestos táctiles (`touch-action: none` en el área de recorte para evitar que la página haga scroll mientras el usuario mueve la foto).
- Validar la resolución mínima de la imagen apenas se carga y mostrar advertencias claras sin bloquear innecesariamente el flujo.

## Flujo de Trabajo Obligatorio en Terminal
1. **Planificación primero:** Ante una feature nueva, leé `docs/PRD.md` y `docs/TASKS.md`. Explicá brevemente qué archivos vas a crear o modificar antes de editar.
2. **Cambios atómicos:** Resolvé una sola tarea de `docs/TASKS.md` por vez. No refactorices código no relacionado sin pedir permiso. Ejecutar máximo UNA tarea (checkbox) de docs/TASKS.md por turno y esperar confirmación explícita del usuario para continuar con la siguiente.
3. **Autoverificación obligatoria:** Después de cada cambio relevante, ejecutá en terminal:
   - `npx tsc --noEmit` (chequeo estricto de TypeScript)
   - `npm run lint`
   - `npm run build` (al finalizar cada hito)
   Si alguno falla, corregilo antes de dar la tarea por terminada.
4. **Dependencias:** Antes de instalar un paquete con `npm install`, justificá por qué es necesario y verificá que sea liviano y mantenido.
5. **Seguridad:** Nunca commitees ni hardcodees API keys o credenciales. Usá siempre `.env.local` y mantené actualizado `.env.example`.