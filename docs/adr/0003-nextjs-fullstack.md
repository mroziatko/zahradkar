# 0003 – Next.js full-stack app in TypeScript

Date: 2026-12-09 · Status: accepted

## Context
Vercel is the primary hosting target, with Docker as the alternative. The app is mostly forms and server-rendered
views plus one interactive map editor.

## Decision
Next.js (App Router) with TypeScript; server components and server actions instead of a separate API.
Libraries: Auth.js (sign-in), Drizzle (database), next-intl (translations), serwist (PWA, planned).
Docker builds use Next's `standalone` output.

## Consequences
- One process to run; no separate backend.
- Next.js 16 changes APIs between majors: read `node_modules/next/dist/docs` before relying on memory.
