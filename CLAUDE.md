# Hriadka – agent guide

Open-source community-garden app (Next.js 16 in `web/`, Postgres, Docker). The user writes in Slovak; code, docs and issues are in English.

## Start of a session
1. Read the open milestone's issues: `gh issue list -R mroziatko/zahradkar --milestone "<M…>"`. Work issue by issue, lowest number first.
2. Before writing Next.js code, read the relevant guide in `web/node_modules/next/dist/docs/` (see `web/AGENTS.md`): this Next.js version differs from training data.
3. For UI, match the design canvas: https://claude.ai/artifact/McZTEDXpv5vVt9Jo2njXgj (read it with the claude-artifacts tools; artboards are `project/*.dc.html`). Decisions in `docs/adr` override the canvas where they differ (e.g. no names of other gardeners, ADR-0007).

## Definition of done for every issue
- Behaviour written as Gherkin in `docs/features/<area>.feature`.
- `docs/architecture/arc42.md` (C4 diagrams in Mermaid) updated; a new ADR in `docs/adr/` for every new decision, listed in `docs/adr/README.md`.
- Runs in Docker: `docker compose up --build`, then `npm run e2e` in `web/` passes, extended with the issue's Gherkin scenarios (`web/e2e/`; sign-in links are read from Mailpit, http://localhost:8025).
- `npm test`, `npx tsc --noEmit` and `npx eslint src e2e` clean in `web/`.
- Commit message ends with `Closes #N`; push to `main`.

## Gotchas
- Schema change: edit `web/src/db/schema.ts`, run `npx drizzle-kit generate` in `web/`, commit the SQL. Migrations apply on server start.
- Auth.js config is lazy (`NextAuth(() => …)`) so env is read at runtime; keep new env reads inside functions, never at module top level, or `next build` fails.
- Every page and server action re-checks access with `requireUser`/`requireAdmin` from `web/src/lib/session.ts`.
- Gardener-facing queries select bed numbers, never other users' names (ADR-0007).
- The git repo uses SHA-256 object format.
- On this developer machine Docker is the Kiri (WSL2) engine whose bridge network is broken: build and run with the host-network workaround in README ("If containers can't reach the network"), i.e. `BUILDX_BUILDER=hriadka-host` plus `-f docker-compose.hostnet.yml`.
