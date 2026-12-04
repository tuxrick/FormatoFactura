<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Arquitectura del proyecto

Antes de escribir o mover código, lee `docs/architecture.md` y síguelo: monolito
modular con arquitectura hexagonal por módulo (`src/modules/<nombre>/` con
`domain`, `application`, `infrastructure`, `presentation`, `composition`).
Las dependencias apuntan solo hacia el dominio y cada módulo se importa
únicamente por `@/modules/<nombre>` o `@/modules/<nombre>/server`.
Si un cambio altera la arquitectura, actualiza el documento.

## Pruebas

Toda funcionalidad se entrega con sus pruebas unitarias en el mismo cambio:
un archivo `*.test.ts(x)` junto al archivo probado, con descripciones en
español (ver la sección "Pruebas" de `docs/architecture.md`). Antes de dar un
cambio por terminado debe pasar `npm run check` (linter, tipos y pruebas con
cobertura mínima).
